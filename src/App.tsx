import { useState, useRef, useEffect } from 'react';
import { open, save, confirm } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getLanguageName, highlightCode } from './codeHighlight';
import './App.css';

type ViewMode = 'edit' | 'preview' | 'split';
type ThemeMode = 'light' | 'dark';
const AUTOSAVE_DELAY = 5 * 60 * 1000;

const markdownComponents: Components = {
  code: ({ className, children, ...props }) => {
    const language = className?.match(/language-(\S+)/)?.[1] ?? '';
    const source = String(children).replace(/\n$/, '');
    return <code className={className} {...props}>{className ? highlightCode(source, language) : children}</code>;
  },
  pre: ({ children }) => {
    const code = Array.isArray(children) ? children[0] : children;
    const className = code && typeof code === 'object' && 'props' in code ? code.props.className : undefined;
    const language = typeof className === 'string' ? className.match(/language-(\S+)/)?.[1] : undefined;
    return (
      <div className="code-block">
        <div className="code-block-header"><span>{getLanguageName(language)}</span></div>
        <pre>{children}</pre>
      </div>
    );
  },
  table: ({ children }) => (
    <div className="markdown-table-wrapper">
      <table>{children}</table>
    </div>
  ),
  input: ({ node: _node, ...props }) => <input {...props} disabled />,
};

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
  const [savedContent, setSavedContent] = useState('');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const storedTheme = window.localStorage.getItem('simplemd-theme');
    return storedTheme === 'dark' ? 'dark' : 'light';
  });
  const [error, setError] = useState<string | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [currentMatch, setCurrentMatch] = useState(0);
  const [selectedText, setSelectedText] = useState('');
  const [zoom, setZoom] = useState(100);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef<{ start: number; end: number } | null>(null);
  const dirtyRef = useRef(false);
  const allowingCloseRef = useRef(false);
  const dirty = content !== savedContent;
  dirtyRef.current = dirty;

  const loadFile = async (path: string) => {
    try {
      await invoke('allow_file_path', { path });
      const text = await readTextFile(path);
      setContent(text);
      setSavedContent(text);
      setFilePath(path);
      setLastSavedAt(new Date());
      setSelectedText('');
      setError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(`Open failed: ${message}`);
    }
  };

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    const registerFileOpenListeners = async () => {
      const initialPath = await invoke<string | null>('initial_file_path');
      if (initialPath) await loadFile(initialPath);
      unlisten = await listen<string>('file-opened', (event) => { void loadFile(event.payload); });
    };
    void registerFileOpenListeners();
    return () => unlisten?.();
  }, []);

  useEffect(() => {
    window.localStorage.setItem('simplemd-theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    if (selectionRef.current && textareaRef.current) {
      const { start, end } = selectionRef.current;
      textareaRef.current.setSelectionRange(start, end);
      textareaRef.current.focus();
      selectionRef.current = null;
    }
  }, [content]);

  useEffect(() => {
    if (!findOpen) return;
    window.setTimeout(() => {
      findInputRef.current?.focus();
      findInputRef.current?.select();
    }, 0);
  }, [findOpen]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setFindOpen(true);
      }
      if (event.key === 'Escape' && findOpen) {
        event.preventDefault();
        setFindOpen(false);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [findOpen]);

  useEffect(() => {
    if (!dirty || !filePath) return;
    const timer = window.setTimeout(async () => {
      try {
        await writeTextFile(filePath, content);
        setSavedContent(content);
        setLastSavedAt(new Date());
        setError(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setError(`Autosave failed: ${message}`);
      }
    }, AUTOSAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [content, filePath, dirty]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    const registerCloseGuard = async () => {
      unlisten = await getCurrentWindow().onCloseRequested(async (event) => {
        if (allowingCloseRef.current || !dirtyRef.current) return;
        event.preventDefault();
        const discard = await confirm('You have unsaved changes. Discard them and close SimpleMD?', {
          title: 'Unsaved changes',
          kind: 'warning',
        });
        if (discard) {
          allowingCloseRef.current = true;
          await getCurrentWindow().close();
        }
      });
    };
    void registerCloseGuard();
    return () => unlisten?.();
  }, []);

  const handleOpen = async () => {
    try {
      setError(null);
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Markdown', extensions: ['md', 'txt', 'markdown'] }],
      });
      const path = typeof selected === 'string' ? selected : Array.isArray(selected) ? selected[0] : null;
      if (path) {
        await loadFile(path);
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
      setSavedContent(content);
      setLastSavedAt(new Date());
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
        setSavedContent(content);
        setLastSavedAt(new Date());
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
    const placeholderStart = start + before.length;
    selectionRef.current = {
      start: placeholderStart,
      end: placeholderStart + (selected ? selected.length : 4),
    };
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
    selectionRef.current = {
      start: start + 1,
      end: start + 1 + linkText.length,
    };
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
    if (!selected) {
      selectionRef.current = { start: start + prefix.length, end: start + replacement.length };
    }
  };

  const findMatches = () => {
    if (!findQuery) return [];
    const matches: number[] = [];
    const lowerContent = content.toLocaleLowerCase();
    const lowerQuery = findQuery.toLocaleLowerCase();
    let index = lowerContent.indexOf(lowerQuery);
    while (index !== -1) {
      matches.push(index);
      index = lowerContent.indexOf(lowerQuery, index + lowerQuery.length);
    }
    return matches;
  };

  const selectMatch = (matchIndex: number) => {
    const matches = findMatches();
    if (!matches.length) return;
    const normalizedIndex = (matchIndex + matches.length) % matches.length;
    const start = matches[normalizedIndex];
    if (start === undefined || !textareaRef.current) return;
    setCurrentMatch(normalizedIndex);
    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(start, start + findQuery.length);
    setSelectedText(findQuery);
  };

  const replaceCurrent = () => {
    const matches = findMatches();
    if (!matches.length) return;
    const start = matches[currentMatch] ?? matches[0];
    if (start === undefined) return;
    const newContent = content.substring(0, start) + replaceQuery + content.substring(start + findQuery.length);
    setContent(newContent);
    selectionRef.current = { start, end: start + replaceQuery.length };
    setCurrentMatch(Math.min(currentMatch, Math.max(0, matches.length - 2)));
  };

  const replaceAll = () => {
    if (!findQuery) return;
    setContent(content.split(findQuery).join(replaceQuery));
    setCurrentMatch(0);
  };

  const updateSelection = (textarea: HTMLTextAreaElement) => {
    setSelectedText(textarea.value.substring(textarea.selectionStart, textarea.selectionEnd));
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
        setSavedContent(text);
        setFilePath(path);
        setLastSavedAt(new Date());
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
      style={{ '--zoom-scale': zoom / 100 } as React.CSSProperties}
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
      {findOpen && (
        <div className="findbar" role="search" aria-label="Find and replace">
          <input
            ref={findInputRef}
            value={findQuery}
            onChange={(event) => { setFindQuery(event.target.value); setCurrentMatch(0); }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') { event.preventDefault(); selectMatch(currentMatch + (event.shiftKey ? -1 : 1)); }
            }}
            placeholder="Find"
            aria-label="Find"
          />
          <span className="match-count">{findQuery ? `${findMatches().length ? currentMatch + 1 : 0} of ${findMatches().length}` : ''}</span>
          <button onClick={() => selectMatch(currentMatch - 1)} title="Previous match">↑</button>
          <button onClick={() => selectMatch(currentMatch + 1)} title="Next match">↓</button>
          <input
            value={replaceQuery}
            onChange={(event) => setReplaceQuery(event.target.value)}
            placeholder="Replace"
            aria-label="Replace"
          />
          <button onClick={replaceCurrent}>Replace</button>
          <button onClick={replaceAll}>Replace all</button>
          <button className="find-close" onClick={() => setFindOpen(false)} aria-label="Close find and replace">×</button>
        </div>
      )}
      <div className="workspace">
        {(viewMode === 'edit' || viewMode === 'split') && (
          <textarea
            ref={textareaRef}
            className="editor"
            value={content}
            spellCheck
            onChange={(e) => { setContent(e.target.value); updateSelection(e.currentTarget); }}
            onSelect={(e) => updateSelection(e.currentTarget)}
            onKeyUp={(e) => updateSelection(e.currentTarget)}
            placeholder="Drop a markdown file here or open one..."
          />
        )}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div className="preview">
            <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{content}</Markdown>
          </div>
        )}
      </div>
      <div className="statusbar">
        <span className={error ? 'error status-path' : 'status-path'}>
          {error || (filePath ? `${filePath}${dirty ? ' • Unsaved changes' : ''}` : 'No file open')}
          {!error && lastSavedAt && !dirty ? ` • Saved ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
        </span>
        <span className="status-controls">
          <span>{selectedText ? `${selectedText.trim() ? selectedText.trim().split(/\s+/).length : 0} selected words` : `${content.trim() ? content.trim().split(/\s+/).length : 0} words`}</span>
          <label className="zoom-control" title="Zoom">
            <span>Zoom</span>
            <input type="range" min="80" max="150" step="5" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} aria-label="Zoom" />
            <span>{zoom}%</span>
          </label>
        </span>
      </div>
    </div>
  );
}

export default App;
