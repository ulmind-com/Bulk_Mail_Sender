import os
from PIL import Image

FESTIVAL_DIR = r"d:\Company Project\Mail Sending\backend\uploads\festival_assets"
os.makedirs(FESTIVAL_DIR, exist_ok=True)

def remove_white_background(input_path: str, output_path: str, tolerance: int = 30, feather: int = 40):
    """Cleanly removes white/near-white background and creates a transparent PNG."""
    if not os.path.exists(input_path):
        print(f"File not found: {input_path}")
        return False
        
    im = Image.open(input_path).convert("RGBA")
    width, height = im.size
    pixels = im.load()
    
    for y in range(height):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            # Distance from pure white
            dist = ((255 - r)**2 + (255 - g)**2 + (255 - b)**2) ** 0.5
            
            if dist <= tolerance:
                pixels[x, y] = (r, g, b, 0)
            elif dist < tolerance + feather:
                # Anti-aliased edge
                alpha = int(255 * ((dist - tolerance) / feather))
                # Remove white fringe from RGB
                ratio = dist / (tolerance + feather)
                nr = min(255, int(r * ratio))
                ng = min(255, int(g * ratio))
                nb = min(255, int(b * ratio))
                pixels[x, y] = (nr, ng, nb, alpha)
                
    im.save(output_path, "PNG")
    print(f"Saved transparent PNG to {output_path} (Size: {im.size})")
    return True

def remove_black_background(input_path: str, output_path: str, threshold: int = 15):
    """Cleanly removes black background for glowing fireworks/sparkles creating transparent PNG."""
    if not os.path.exists(input_path):
        print(f"File not found: {input_path}")
        return False
        
    im = Image.open(input_path).convert("RGBA")
    width, height = im.size
    pixels = im.load()
    
    for y in range(height):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            max_c = max(r, g, b)
            if max_c <= threshold:
                pixels[x, y] = (0, 0, 0, 0)
            else:
                alpha = min(255, int(255 * ((max_c / 255.0) ** 0.65)))
                scale = 255.0 / max(alpha, 1)
                nr = min(255, int(r * scale))
                ng = min(255, int(g * scale))
                nb = min(255, int(b * scale))
                pixels[x, y] = (nr, ng, nb, alpha)
                
    im.save(output_path, "PNG")
    print(f"Saved transparent PNG to {output_path} (Size: {im.size})")
    return True

if __name__ == "__main__":
    print("Background removal utilities initialized.")
