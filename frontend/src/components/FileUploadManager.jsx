import React, { useState, useRef } from 'react';
import { 
  UploadCloud, 
  FileText, 
  Paperclip, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  FileArchive,
  Image,
  File
} from 'lucide-react';
import api from '../api';
import { useToast } from './Toast';

export default function FileUploadManager({ attachments = [], onAttachmentsChange, onSetAsHeroBanner }) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const toast = useToast();

  const formatSize = (bytes) => {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (filename = '') => {
    const ext = filename.split('.').pop().toLowerCase();
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return <FileArchive className="w-5 h-5 text-amber-500" />;
    }
    if (['png', 'jpg', 'jpeg', 'svg', 'gif', 'webp'].includes(ext)) {
      return <Image className="w-5 h-5 text-indigo-500" />;
    }
    if (['pdf', 'doc', 'docx', 'txt', 'rtf'].includes(ext)) {
      return <FileText className="w-5 h-5 text-blue-500" />;
    }
    return <File className="w-5 h-5 text-slate-500" />;
  };

  const handleUpload = async (fileList) => {
    if (!fileList || fileList.length === 0) return;

    const formData = new FormData();
    for (let i = 0; i < fileList.length; i++) {
      formData.append('files', fileList[i]);
    }

    setUploading(true);
    try {
      const res = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const newUploaded = res.data;
      onAttachmentsChange([...attachments, ...newUploaded]);
      toast.success(`${newUploaded.length} file(s) attached successfully!`);
    } catch (err) {
      toast.error(err.message || 'File upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUpload(e.dataTransfer.files);
    }
  };

  const handleRemove = async (index, att) => {
    try {
      if (att.filename) {
        await api.delete(`/upload/${att.filename}`);
      }
    } catch (e) {
      // Ignore delete failure on backend
    }
    const updated = attachments.filter((_, i) => i !== index);
    onAttachmentsChange(updated);
    toast.info('Attachment removed.');
  };

  const totalSize = attachments.reduce((acc, a) => acc + (a.file_size || 0), 0);

  return (
    <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
            <Paperclip className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">Email File Attachments</h4>
            <p className="text-xs text-slate-500">Upload deliverables directly from your computer to attach to bulk emails</p>
          </div>
        </div>

        {attachments.length > 0 && (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200/60">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{attachments.length} Attached ({formatSize(totalSize)})</span>
          </span>
        )}
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2 ${
          isDragging
            ? 'border-blue-500 bg-blue-50/60 scale-[0.99]'
            : 'border-slate-300 hover:border-blue-400 hover:bg-slate-100/50 bg-white'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={(e) => handleUpload(e.target.files)}
          className="hidden"
        />

        {uploading ? (
          <div className="py-2 flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <span className="text-xs font-medium text-slate-600">Uploading and preparing attachments...</span>
          </div>
        ) : (
          <>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-slate-800">
                <span className="text-blue-600 hover:underline">Click to browse</span> or drag and drop files here
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Supports PDF, ZIP, DOCX, XLSX, Images, Deliverables (Any file type)
              </p>
            </div>
          </>
        )}
      </div>

      {/* Uploaded Files List */}
      {attachments.length > 0 && (
        <div className="space-y-2 pt-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Attached Deliverables ({attachments.length})
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {attachments.map((att, index) => (
              <div
                key={index}
                className="p-3 bg-white border border-slate-200/90 rounded-xl flex items-center justify-between gap-3 shadow-sm hover:border-slate-300 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shrink-0 p-1.5 rounded-lg bg-slate-50 border border-slate-100">
                    {getFileIcon(att.original_name || att.filename)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate" title={att.original_name || att.filename}>
                      {att.original_name || att.filename}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formatSize(att.file_size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onSetAsHeroBanner && ['png', 'jpg', 'jpeg', 'webp'].includes((att.original_name || att.filename).split('.').pop().toLowerCase()) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetAsHeroBanner(att.file_url);
                        toast.success('Image set as Top Graphic Flyer Banner!');
                      }}
                      className="text-[10px] font-bold text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200/80 px-2 py-1 rounded-md transition-colors"
                      title="Use this uploaded image as the Top Graphic Flyer Banner (2nd PDF style)"
                    >
                      Set as GD Banner
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(index, att);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Remove attachment"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
