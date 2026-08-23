import { useState, useEffect } from 'react';
import { api } from '../api';
import { BoardTemplate, Board } from '../types';
import { useConfirm } from '../contexts/ConfirmContext';
import { useTranslation } from 'react-i18next'

export default function TemplateGallery() {
  const { t } = useTranslation()
  const confirm = useConfirm();
  const [templates, setTemplates] = useState<BoardTemplate[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);

  // "Use template" modal state
  const [usingTemplate, setUsingTemplate] = useState<BoardTemplate | null>(null);
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardDesc, setNewBoardDesc] = useState('');

  // "Save as template" modal state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveBoardId, setSaveBoardId] = useState('');
  const [saveTemplateName, setSaveTemplateName] = useState('');
  const [saveTemplateDesc, setSaveTemplateDesc] = useState('');

  const [error, setError] = useState('');

  useEffect(() => {
    loadTemplates();
    loadBoards();
  }, []);

  const loadTemplates = async () => {
    try {
      const data = await api.getTemplates();
      setTemplates(data);
    } catch (err) {
      console.error('Failed to load templates:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadBoards = async () => {
    try {
      const data = await api.getBoards();
      setBoards(data.filter((b: Board) => !b.archived));
    } catch (err) {
      console.error('Failed to load boards:', err);
    }
  };

  const handleUseTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usingTemplate) return;
    setError('');
    try {
      await api.useTemplate(usingTemplate.id, newBoardName, newBoardDesc);
      setUsingTemplate(null);
      setNewBoardName('');
      setNewBoardDesc('');
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message || 'Failed to create board from template');
    }
  };

  const handleSaveAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.createTemplateFromBoard(saveBoardId, saveTemplateName, saveTemplateDesc);
      setShowSaveModal(false);
      setSaveBoardId('');
      setSaveTemplateName('');
      setSaveTemplateDesc('');
      loadTemplates();
    } catch (err: any) {
      setError(err.message || 'Failed to save template');
    }
  };

  const handleDeleteTemplate = async (tpl: BoardTemplate) => {
    if (!await confirm(t('deleteTemplateNameThisCannotBeUndone', 'Delete template "{{name}}"? This cannot be undone.', { name: tpl.name }), { confirmLabel: 'Delete' })) return;
    try {
      await api.deleteTemplate(tpl.id);
      loadTemplates();
    } catch (err: any) {
      alert(err.message || 'Failed to delete template');
    }
  };

  if (loading) {
    return <div className="loading"><div className="spinner"></div></div>;
  }

  return (
    <div className="template-gallery">
      <div className="panel-header">
        <h2>{t('templates', 'Templates')}</h2>
        <button onClick={() => { setShowSaveModal(true); setError(''); }} className="btn-primary btn-sm">
          {t('saveBoardAsTemplate', '+ Save Board as Template')}
        </button>
      </div>

      {templates.length === 0 ? (
        <div className="empty-state"><p>{t('noTemplatesYet', 'No templates yet.')}</p></div>
      ) : (
        <div className="templates-grid">
          {templates.map(tpl => (
            <div key={tpl.id} className="template-card">
              <div className="template-card-preview">
                {(tpl.data?.columns || []).map((col, i) => (
                  <div key={i} className="template-col-preview">
                    <div className="template-col-name">{col.name}</div>
                    {(col.cards || []).slice(0, 3).map((_, j) => (
                      <div key={j} className="template-card-line" />
                    ))}
                  </div>
                ))}
              </div>
              <div className="template-card-body">
                <div className="template-card-header">
                  <h3>{tpl.name}</h3>
                  {tpl.is_builtin && <span className="template-badge">{t('builtin', 'Built-in')}</span>}
                </div>
                {tpl.description && <p className="template-desc">{tpl.description}</p>}
                <div className="template-meta">{t('column_countColumnsCard_countCards', '{{column_count}} columns · {{card_count}} cards', { column_count: tpl.column_count, card_count: tpl.card_count })}</div>
                <div className="template-actions">
                  <button
                    className="btn-primary btn-sm"
                    onClick={() => { setUsingTemplate(tpl); setNewBoardName(''); setNewBoardDesc(''); setError(''); }}
                  >
                    {t('useTemplate', 'Use Template')}
                  </button>
                  {!tpl.is_builtin && (
                    <button
                      className="btn-danger btn-sm"
                      onClick={() => handleDeleteTemplate(tpl)}
                    >
                      {t('delete', 'Delete')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Use Template Modal */}
      {usingTemplate && (
        <div className="modal-overlay" onClick={() => setUsingTemplate(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>{t('createBoardFromName', 'Create Board from "{{name}}"', { name: usingTemplate.name })}</h3>
            <form onSubmit={handleUseTemplate}>
              <div className="form-group">
                <label htmlFor="tpl-board-name">{t('boardName', 'Board Name')}</label>
                <input
                  id="tpl-board-name"
                  type="text"
                  value={newBoardName}
                  onChange={e => setNewBoardName(e.target.value)}
                  required
                  maxLength={255}
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label htmlFor="tpl-board-desc">{t('descriptionOptional', 'Description (optional)')}</label>
                <textarea
                  id="tpl-board-desc"
                  value={newBoardDesc}
                  onChange={e => setNewBoardDesc(e.target.value)}
                  maxLength={10000}
                  rows={3}
                />
              </div>
              {error && <div className="error">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setUsingTemplate(null)}>{t('cancel', 'Cancel')}</button>
                <button type="submit" className="btn-primary">{t('createBoard', 'Create Board')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Save Board as Template Modal */}
      {showSaveModal && (
        <div className="modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>{t('saveBoardAsTemplate2', 'Save Board as Template')}</h3>
            <form onSubmit={handleSaveAsTemplate}>
              <div className="form-group">
                <label htmlFor="save-board-select">{t('board', 'Board')}</label>
                <select
                  id="save-board-select"
                  value={saveBoardId}
                  onChange={e => {
                    setSaveBoardId(e.target.value);
                    if (!saveTemplateName) {
                      const board = boards.find(b => b.id === e.target.value);
                      if (board) setSaveTemplateName(board.name + ' Template');
                    }
                  }}
                  required
                >
                  <option value="">{t('selectABoard', 'Select a board...')}</option>
                  {boards.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="save-tpl-name">{t('templateName', 'Template Name')}</label>
                <input
                  id="save-tpl-name"
                  type="text"
                  value={saveTemplateName}
                  onChange={e => setSaveTemplateName(e.target.value)}
                  required
                  maxLength={255}
                />
              </div>
              <div className="form-group">
                <label htmlFor="save-tpl-desc">{t('descriptionOptional', 'Description (optional)')}</label>
                <textarea
                  id="save-tpl-desc"
                  value={saveTemplateDesc}
                  onChange={e => setSaveTemplateDesc(e.target.value)}
                  maxLength={10000}
                  rows={3}
                />
              </div>
              {error && <div className="error">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowSaveModal(false)}>{t('cancel', 'Cancel')}</button>
                <button type="submit" className="btn-primary">{t('saveTemplate', 'Save Template')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
