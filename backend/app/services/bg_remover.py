import os
import math
from collections import deque
from typing import Tuple, Dict, Any
from PIL import Image


def _color_dist(c1: Tuple[int, int, int], c2: Tuple[int, int, int]) -> float:
    return math.sqrt((c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2)


def _sample_border_color(pixels, width: int, height: int) -> Tuple[Tuple[int, int, int], float]:
    """
    Samples perimeter pixels (corners + border segments) to detect the dominant
    background color and estimate border color variance.
    """
    samples = []
    step_x = max(1, width // 24)
    step_y = max(1, height // 24)

    for x in range(0, width, step_x):
        samples.append(pixels[x, 0][:3])
        samples.append(pixels[x, height - 1][:3])
    for y in range(0, height, step_y):
        samples.append(pixels[0, y][:3])
        samples.append(pixels[width - 1, y][:3])

    # Include corners with higher weight
    corners = [
        pixels[0, 0][:3],
        pixels[width - 1, 0][:3],
        pixels[0, height - 1][:3],
        pixels[width - 1, height - 1][:3],
    ]
    samples.extend(corners * 3)

    # Median per channel is robust against foreground touching one border
    rs = sorted(c[0] for c in samples)
    gs = sorted(c[1] for c in samples)
    bs = sorted(c[2] for c in samples)
    mid = len(samples) // 2
    bg = (rs[mid], gs[mid], bs[mid])

    # Measure median absolute spread to adapt tolerance for slight gradients/JPEG noise
    dists = sorted(_color_dist(c, bg) for c in samples)
    spread = dists[int(len(dists) * 0.75)]
    return bg, spread


def remove_background_auto(input_path: str, output_path: str) -> Dict[str, Any]:
    """
    Production-grade automatic background removal for uploaded custom accent images.
    - Preserves pre-existing alpha transparency if already transparent.
    - Otherwise performs perimeter BFS flood-fill + anti-aliased edge feathering
      + color decontamination to cleanly remove solid/noisy/gradient backgrounds
      without damaging enclosed foreground details.
    - Auto-crops tightly and caps dimensions cleanly for email delivery.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Input image not found: {input_path}")

    im = Image.open(input_path).convert("RGBA")

    # Downscale very large images before BFS for fast, crisp processing
    max_process_dim = 900
    if max(im.size) > max_process_dim:
        im.thumbnail((max_process_dim, max_process_dim), Image.Resampling.LANCZOS)

    width, height = im.size
    pixels = im.load()

    # 1. Check if image already has real transparency around borders
    transparent_border = 0
    total_border = 0
    for x in range(0, width, max(1, width // 30)):
        for y in (0, height - 1):
            total_border += 1
            if pixels[x, y][3] < 240:
                transparent_border += 1
    for y in range(0, height, max(1, height // 30)):
        for x in (0, width - 1):
            total_border += 1
            if pixels[x, y][3] < 240:
                transparent_border += 1

    already_transparent = total_border > 0 and (transparent_border / total_border) > 0.25

    if not already_transparent:
        bg_color, spread = _sample_border_color(pixels, width, height)
        # Adaptive tolerance: handles JPEG artifacts & subtle studio gradients cleanly
        tolerance = max(34.0, min(62.0, 36.0 + spread * 1.15))
        local_step_tol = 18.0
        feather = 32.0

        visited = bytearray(width * height)
        bg_mask = bytearray(width * height)
        queue = deque()

        def try_enqueue(px: int, py: int):
            idx = py * width + px
            if visited[idx]:
                return
            r, g, b, a = pixels[px, py]
            if a < 15 or _color_dist((r, g, b), bg_color) <= tolerance:
                visited[idx] = 1
                queue.append((px, py, (r, g, b)))

        # Seed perimeter pixels
        for x in range(width):
            try_enqueue(x, 0)
            try_enqueue(x, height - 1)
        for y in range(height):
            try_enqueue(0, y)
            try_enqueue(width - 1, y)

        # Flood fill connected background
        while queue:
            cx, cy, prev_rgb = queue.popleft()
            c_idx = cy * width + cx
            bg_mask[c_idx] = 1
            curr_rgb = pixels[cx, cy][:3]

            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < width and 0 <= ny < height:
                    n_idx = ny * width + nx
                    if visited[n_idx]:
                        continue
                    nr, ng, nb, na = pixels[nx, ny]
                    n_rgb = (nr, ng, nb)
                    if na < 15 or (
                        _color_dist(n_rgb, bg_color) <= tolerance
                        and _color_dist(n_rgb, prev_rgb) <= local_step_tol + 12.0
                    ):
                        visited[n_idx] = 1
                        queue.append((nx, ny, curr_rgb))

        # Apply alpha transparency for background mask + smooth anti-aliased boundary feathering
        for y in range(height):
            row_off = y * width
            for x in range(width):
                idx = row_off + x
                r, g, b, a = pixels[x, y]
                if bg_mask[idx]:
                    pixels[x, y] = (0, 0, 0, 0)
                    continue

                # Check if pixel touches cleared background for smooth edge feathering
                touches_bg = False
                for nx, ny in (
                    (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1),
                    (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1), (x + 1, y + 1)
                ):
                    if 0 <= nx < width and 0 <= ny < height and bg_mask[ny * width + nx]:
                        touches_bg = True
                        break

                if touches_bg:
                    d = _color_dist((r, g, b), bg_color)
                    if d < tolerance + feather:
                        frac = max(0.0, min(1.0, (d - (tolerance * 0.72)) / (feather + tolerance * 0.28)))
                        new_alpha = int(a * frac)
                        if new_alpha <= 8:
                            pixels[x, y] = (0, 0, 0, 0)
                        else:
                            # Despill background fringe (un-premultiply against bg_color)
                            alpha_f = new_alpha / 255.0
                            dr = max(0, min(255, int((r - (1.0 - alpha_f) * bg_color[0]) / max(alpha_f, 0.15))))
                            dg = max(0, min(255, int((g - (1.0 - alpha_f) * bg_color[1]) / max(alpha_f, 0.15))))
                            db = max(0, min(255, int((b - (1.0 - alpha_f) * bg_color[2]) / max(alpha_f, 0.15))))
                            pixels[x, y] = (dr, dg, db, new_alpha)

    # 2. Tight auto-crop around non-transparent subject with clean 8px padding
    bbox = im.getbbox()
    if bbox:
        pad = 8
        crop_box = (
            max(0, bbox[0] - pad),
            max(0, bbox[1] - pad),
            min(width, bbox[2] + pad),
            min(height, bbox[3] + pad),
        )
        im = im.crop(crop_box)

    # 3. Cap final output size for optimal email rendering
    max_email_dim = 560
    if max(im.size) > max_email_dim:
        im.thumbnail((max_email_dim, max_email_dim), Image.Resampling.LANCZOS)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    im.save(output_path, "PNG", optimize=True)

    return {
        "width": im.size[0],
        "height": im.size[1],
        "already_transparent": already_transparent,
        "bg_removed": True,
    }
