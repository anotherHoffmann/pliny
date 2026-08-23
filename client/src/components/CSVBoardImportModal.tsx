import { useState, useRef } from 'react';
import { api } from '../api';
import { useTranslation, Trans } from 'react-i18next'

interface CSVBoardImportModalProps {
  onClose: () => void;
  onImportComplete: () => void;
  onSelectBoard: (boardId: string, boardName: string) => void;
}

interface PreviewData {
  importId: string;
  headers: string[];
  suggestedMapping: Record<string, string>;
  sampleRows: Record<string, string>[];
  rowCount: number;
}

const PLINY_FIELDS = [
  { value: 'skip', label: 'Skip' },
  { value: 'title', label: 'Title' },
  { value: 'description', label: 'Description' },
  { value: 'column', label: 'Column' },
  { value: 'assignees', label: 'Assignees' },
  { value: 'labels', label: 'Labels' },
  { value: 'due_date', label: 'Due Date' },
  { value: 'start_date', label: 'Start Date' },
  { value: 'position', label: 'Position' },
  { value: 'parent_card', label: 'Parent Card' },
];

interface ImportResult {
  boardId: string;
  boardName: string;
  created: number;
  columnCount: number;
  errors: { row: number; field: string; message: string }[];
}

export default function CSVBoardImportModal({ onClose, onImportComplete, onSelectBoard }: CSVBoardImportModalProps) {
  const { t } = useTranslation()
  const [step, setStep] = useState<'upload' | 'map' | 'done'>('upload');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [boardName, setBoardName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a CSV file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File size must be under 5MB');
      return;
    }

    setLoading(true);
    setError(null);
    setFileName(file.name);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const token = api.getToken();
      const response = await fetch('/api/csv/board-import/preview', {
        method: 'POST',
        headers: token ? { 'Authorization': t('bearerToken', 'Bearer {{token}}', { token }) } : {},
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: t('uploadFailed', 'Upload failed') }));
        throw new Error(err.error || 'Upload failed');
      }

      const data: PreviewData = await response.json();
      setPreview(data);
      setMapping(data.suggestedMapping);
      setStep('map');
    } catch (err: any) {
      setError(err.message || 'Failed to parse CSV');
      setFileName(null);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleConfirm = async () => {
    if (!preview) return;

    setLoading(true);
    setError(null);

    try {
      const token = api.getToken();
      const response = await fetch('/api/csv/board-import/confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': t('bearerToken', 'Bearer {{token}}', { token }) } : {}),
        },
        body: JSON.stringify({ importId: preview.importId, mapping, boardName }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: 'Import failed' }));
        throw new Error(err.error || 'Import failed');
      }

      const result: ImportResult = await response.json();
      setImportResult(result);
      setStep('done');
      onImportComplete();
    } catch (err: any) {
      setError(err.message || 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const updateMapping = (header: string, field: string) => {
    setMapping(prev => ({ ...prev, [header]: field }));
  };

  const mappedTitleCount = Object.values(mapping).filter(v => v === 'title').length;
  const mappedCount = Object.values(mapping).filter(v => v !== 'skip').length;

  // Derive columns-to-be-created from sampleRows
  const columnHeader = Object.entries(mapping).find(([_, field]) => field === 'column')?.[0];
  const previewColumns: string[] = [];
  if (columnHeader && preview) {
    const seen = new Set<string>();
    for (const row of preview.sampleRows) {
      const val = (row[columnHeader] || '').trim();
      if (val && !seen.has(val)) {
        seen.add(val);
        previewColumns.push(val);
      }
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal ${step === 'map' ? 'modal-csv-import' : ''}`} onClick={(e) => e.stopPropagation()}>
        <h2>{t('newBoardFromCsv', 'New Board from CSV')}</h2>

        {step !== 'done' && (
          <div className="csv-steps">
            <div className={`csv-step ${step === 'upload' ? 'active' : 'completed'}`}>
              <span className="csv-step-num">{step === 'upload' ? '1' : '\u2713'}</span>
              {t('upload', 'Upload')}
            </div>
            <div className="csv-step-line" />
            <div className={`csv-step ${step === 'map' ? 'active' : ''}`}><Trans i18nKey="spanClassnamecsvstepnum2spanMapName"><span className="csv-step-num">2</span>
              Map & Name</Trans></div>
          </div>
        )}

        {step === 'upload' && (
          <div
            className={`csv-drop-zone${dragOver ? ' drag-over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              style={{ display: 'none' }}
            />
            {loading ? (
              <div className="loading-inline"><div className="spinner"></div></div>
            ) : (
              <>
                <svg className="csv-upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                {fileName ? (
                  <p className="csv-filename">{fileName}</p>
                ) : (
                  <>
                    <p className="csv-drop-title">{t('dropCsvFileHere', 'Drop CSV file here')}</p>
                    <p className="csv-drop-hint">{t('orClickToBrowseMax5mb', 'or click to browse (max 5MB)')}</p>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {step === 'map' && preview && (
          <>
            <div className="csv-board-name-row">
              <label htmlFor="csv-board-name">{t('boardName', 'Board Name')}</label>
              <input
                id="csv-board-name"
                type="text"
                value={boardName}
                onChange={(e) => setBoardName(e.target.value)}
                placeholder={t('myNewBoard', 'My New Board')}
                maxLength={100}
                autoFocus
              />
            </div>

            <p className="modal-subtitle">{t('rowcountRowsFrom', '{{rowCount}} rows from', { rowCount: preview.rowCount })}<strong>{fileName}</strong>{t('mappedcountOfLengthColumnsMapped', '. {{mappedCount}} of {{length}} columns mapped.', { mappedCount, length: preview.headers.length })}</p>

            <div className="csv-mapping-table">
              <div className="csv-mapping-header">
                <span>{t('csvColumn', 'CSV Column')}</span>
                <span>{t('mapsTo', 'Maps To')}</span>
              </div>
              {preview.headers.map(header => (
                <div key={header} className={`csv-mapping-row${mapping[header] !== 'skip' ? ' mapped' : ''}`}>
                  <span className="csv-header-name" title={header}>{header}</span>
                  <select
                    value={mapping[header] || 'skip'}
                    onChange={(e) => updateMapping(header, e.target.value)}
                  >
                    {PLINY_FIELDS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="csv-columns-preview">
              <strong>{t('columnsToBeCreated', 'Columns to be created:')} </strong>
              {previewColumns.length > 0 ? (
                <span>{previewColumns.join(', ')}{preview.rowCount > preview.sampleRows.length ? t('fromPreviewRows', ' (from preview rows)') : ''}</span>
              ) : (
                <span>{t('1ColumnTasksDefault', '1 column: Tasks (default)')}</span>
              )}
            </div>

            {mappedTitleCount === 0 && (
              <div className="csv-error">{t('aColumnMustBeMappedToTitleToImportCards', 'A column must be mapped to Title to import cards.')}</div>
            )}

            {preview.sampleRows.length > 0 && (
              <div className="csv-preview">
                <p className="csv-preview-label">{t('previewFirstLengthRows', 'Preview (first {{length}} rows)', { length: preview.sampleRows.length })}</p>
                <div className="csv-preview-scroll">
                  <table>
                    <thead>
                      <tr>
                        {preview.headers.filter(h => mapping[h] !== 'skip').map(h => (
                          <th key={h}>{PLINY_FIELDS.find(f => f.value === mapping[h])?.label || h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.sampleRows.map((row, i) => (
                        <tr key={i}>
                          {preview.headers.filter(h => mapping[h] !== 'skip').map(h => (
                            <td key={h} title={row[h] || ''}>{row[h] || ''}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {step === 'done' && importResult && (
          <div className="csv-import-result">
            <svg className="csv-success-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="8 12 11 15 16 9" />
            </svg>
            <p className="csv-result-count">{t('createdCard', '{{created}} card', { created: importResult.created })}{importResult.created !== 1 ? 's' : ''}{t('importedIntoLdquoboardnamerdquo', 'imported into &ldquo;{{boardName}}&rdquo;', { boardName: importResult.boardName })}</p>
            {importResult.errors.length > 0 && (
              <div className="csv-import-warnings">
                <p className="csv-warnings-label">{t('lengthWarning', '{{length}} warning', { length: importResult.errors.length })}{importResult.errors.length !== 1 ? 's' : ''}:</p>
                <ul>
                  {importResult.errors.slice(0, 10).map((err, i) => (
                    <li key={i}>{t('rowRowMessage', 'Row {{row}}: {{message}}', { row: err.row, message: err.message })}</li>
                  ))}
                  {importResult.errors.length > 10 && <li>{t('and', '...and')} {importResult.errors.length - 10} more</li>}
                </ul>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="csv-error">{error}</div>
        )}

        <div className="modal-actions">
          {step === 'map' && (
            <button onClick={() => { setStep('upload'); setPreview(null); setError(null); setFileName(null); }} className="btn-secondary" style={{ marginRight: 'auto' }}>
              {t('back', 'Back')}
            </button>
          )}
          <button onClick={onClose} className="btn-secondary">
            {step === 'done' ? 'Close' : 'Cancel'}
          </button>
          {step === 'map' && (
            <button
              onClick={handleConfirm}
              className="btn-primary"
              disabled={loading || mappedTitleCount !== 1 || !boardName.trim()}
            >
              {loading ? 'Creating...' : t('createBoardImportValCards', 'Create Board & Import {{val}} Cards', { val: preview?.rowCount || 0 })}
            </button>
          )}
          {step === 'done' && importResult && (
            <button
              onClick={() => onSelectBoard(importResult.boardId, importResult.boardName)}
              className="btn-primary"
            >
              {t('goToBoardRarr', 'Go to board &rarr;')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
