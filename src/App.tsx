import { useState, useRef, useEffect } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { invoke } from '@tauri-apps/api/core';
import Markdown from 'react-markdown';
import './App.css';

type ViewMode = 'edit' | 'preview' | 'split';
type ThemeMode = 'light' | 'dark';

const icons = {
  bold: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5h5.2a3.2 3.2 0 0 1 0 6.4H8V5Z" />
      <path d="M8 11.4h6a3.8 3.8 0 0 1 0 7.6H8v-7.6Z" />
      <path d="M8 5v14" />
    </svg>
  ),
  italic: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 5h8" />
      <path d="M6 19h8" />
      <path d="M14 5 10 19" />
    </svg>
  ),
  strike: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 8.5c.8-2.1 2.6-3.5 5.1-3.5 2.1 0 3.7.8 4.7 2.2" />
      <path d="M6 12h12" />
      <path d="M17.2 15.5c-.7 2.2-2.6 3.5-5.1 3.5-2.4 0-4.3-1.1-5.3-3" />
    </svg>
  ),
  link: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10.2 13.8a4 4 0 0 0 5.6 0l2-2a4 4 0 0 0-5.6-5.6l-1.1 1.1" />
      <path d="M13.8 10.2a4 4 0 0 0-5.6 0l-2 2a4 4 0 0 0 5.6 5.6l1.1-1.1" />
    </svg>
  ),
  code: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 8-4 4 4 4" />
      <path d="m15 8 4 4-4 4" />
      <path d="m13 6-2 12" />
    </svg>
  ),
  bulletList: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 7h10" />
      <path d="M9 12h10" />
      <path d="M9 17h10" />
      <path d="M5 7h.01" />
      <path d="M5 12h.01" />
      <path d="M5 17h.01" />
    </svg>
  ),
  orderedList: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 7h9" />
      <path d="M10 12h9" />
      <path d="M10 17h9" />
      <path d="M4.5 8V5.5L3.8 6" />
      <path d="M3.7 12h1.4l-1.4 2h1.6" />
      <path d="M3.8 17h1.4c.5 0 .8.3.8.7s-.3.8-.8.8H3.9" />
    </svg>
  ),
  open: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 18.5V6.5A1.5 1.5 0 0 1 5.5 5h4l2 2h7A1.5 1.5 0 0 1 20 8.5v10A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5Z" />
      <path d="M4 10h16" />
    </svg>
  ),
  save: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 4h10l2 2v14H6V4Z" />
      <path d="M9 4v5h6V4" />
      <path d="M9 16h6" />
    </svg>
  ),
  saveAs: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 4h10l2 2v6" />
      <path d="M5 4v16h7" />
      <path d="M8 4v5h6V4" />
      <path d="m15 19 4-4 2 2-4 4h-2v-2Z" />
    </svg>
  ),
  sun: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z" />
      <path d="M12 3.5v2" />
      <path d="M12 18.5v2" />
      <path d="M5.99 5.99 7.4 7.4" />
      <path d="m16.6 16.6 1.41 1.41" />
      <path d="M3.5 12h2" />
      <path d="M18.5 12h2" />
      <path d="M5.99 18.01 7.4 16.6" />
      <path d="m16.6 7.4 1.41-1.41" />
    </svg>
  ),
  moon: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19.2 15.7A7.8 7.8 0 0 1 8.3 4.8 8 8 0 1 0 19.2 15.7Z" />
    </svg>
  ),
};

function App() {
  const [content, setContent] = useState('');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const storedTheme = window.localStorage.getItem('simplemd-theme');
    return storedTheme === 'dark' ? 'dark' : 'light';
  });
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cursorPosRef = useRef<number | null>(null);

  useEffect(() => {
    window.localStorage.setItem('simplemd-theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    if (cursorPosRef.current !== null && textareaRef.current) {
      textareaRef.current.setSelectionRange(cursorPosRef.current, cursorPosRef.current);
      textareaRef.current.focus();
      cursorPosRef.current = null;
    }
  }, [content]);

  const handleOpen = async () => {
    try {
      setError(null);
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Markdown', extensions: ['md', 'txt', 'markdown'] }],
      });
      const path = typeof selected === 'string' ? selected : Array.isArray(selected) ? selected[0] : null;
      if (path) {
        await invoke('allow_file_path', { path });
        const text = await readTextFile(path);
        setContent(text);
        setFilePath(path);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(`Open failed: ${message}`);
    }
  };

  const handleSave = async () => {
    try {
      setError(null);
      if (!filePath) {
        await handleSaveAs();
        return;
      }
      await writeTextFile(filePath, content);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(`Save failed: ${message}`);
    }
  };

  const handleSaveAs = async () => {
    try {
      setError(null);
      const selected = await save({
        filters: [{ name: 'Markdown', extensions: ['md'] }],
        defaultPath: filePath || undefined,
      });
      if (selected) {
        await invoke('allow_file_path', { path: selected });
        await writeTextFile(selected, content);
        setFilePath(selected);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(`Save As failed: ${message}`);
    }
  };

  const wrapSelection = (before: string, after: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.substring(start, end);
    const replacement = before + (selected || 'text') + after;
    const newContent = content.substring(0, start) + replacement + content.substring(end);
    setContent(newContent);
    cursorPosRef.current = start + before.length + (selected ? selected.length : 4);
  };

  const insertLink = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.substring(start, end);
    const linkText = selected || 'link text';
    const replacement = `[${linkText}](url)`;
    const newContent = content.substring(0, start) + replacement + content.substring(end);
    setContent(newContent);
    cursorPosRef.current = start + replacement.indexOf('url');
  };

  const insertList = (prefix: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.substring(start, end);
    const text = selected || 'list item';
    const replacement = text.split('\n').map(line => `${prefix}${line}`).join('\n');
    const newContent = content.substring(0, start) + replacement + content.substring(end);
    setContent(newContent);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const file = files[0];
      try {
        setError(null);
        const path = (file as any).path || file.name;
        await invoke('allow_file_path', { path });
        const text = await file.text();
        setContent(text);
        setFilePath(path);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setError(`Drop failed: ${message}`);
      }
    }
  };

  return (
    <div
      className="app"
      data-theme={themeMode}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div className="toolbar">
        <div className="toolbar-group icon-group">
          <button className="icon-button" onClick={() => wrapSelection('**', '**')} title="Bold" aria-label="Bold">{icons.bold}</button>
          <button className="icon-button" onClick={() => wrapSelection('*', '*')} title="Italic" aria-label="Italic">{icons.italic}</button>
          <button className="icon-button" onClick={() => wrapSelection('~~', '~~')} title="Strikethrough" aria-label="Strikethrough">{icons.strike}</button>
          <button className="icon-button" onClick={insertLink} title="Link" aria-label="Link">{icons.link}</button>
          <button className="icon-button" onClick={() => wrapSelection('`', '`')} title="Code" aria-label="Code">{icons.code}</button>
          <button className="icon-button" onClick={() => insertList('- ')} title="Bullet list" aria-label="Bullet list">{icons.bulletList}</button>
          <button className="icon-button" onClick={() => insertList('1. ')} title="Numbered list" aria-label="Numbered list">{icons.orderedList}</button>
        </div>
        <div className="toolbar-group segmented-control" aria-label="View mode">
          <button
            className={viewMode === 'edit' ? 'active' : ''}
            onClick={() => setViewMode('edit')}
          >Edit</button>
          <button
            className={viewMode === 'preview' ? 'active' : ''}
            onClick={() => setViewMode('preview')}
          >Preview</button>
          <button
            className={viewMode === 'split' ? 'active' : ''}
            onClick={() => setViewMode('split')}
          >Split</button>
        </div>
        <div className="toolbar-group icon-group file-actions">
          <button className="icon-button" onClick={handleOpen} title="Open" aria-label="Open">{icons.open}</button>
          <button className="icon-button" onClick={handleSave} title="Save" aria-label="Save">{icons.save}</button>
          <button className="icon-button" onClick={handleSaveAs} title="Save As" aria-label="Save As">{icons.saveAs}</button>
          <button
            className="icon-button"
            onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
            title={themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {themeMode === 'dark' ? icons.sun : icons.moon}
          </button>
        </div>
      </div>
      <div className="workspace">
        {(viewMode === 'edit' || viewMode === 'split') && (
          <textarea
            ref={textareaRef}
            className="editor"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Drop a markdown file here or open one..."
          />
        )}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div className="preview">
            <Markdown>{content}</Markdown>
          </div>
        )}
      </div>
      <div className="statusbar">
        {error ? <span className="error">{error}</span> : filePath ? filePath : 'No file open'}
      </div>
    </div>
  );
}

export default App;
