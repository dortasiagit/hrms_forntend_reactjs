import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Plus, Search, Upload } from 'lucide-react';
import { format } from 'date-fns';
import { api } from '../../api/client.js';
import { Button, Input, Modal } from '../../components/ui/UIKit.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { PROFILE_DOCUMENTS } from './profileDocuments.js';

const DEFAULT_FOLDERS = [
  { id: 'passport', name: 'Passport & Visa' },
  { id: 'education', name: 'Educational Certificates' },
  { id: 'course', name: 'Course Certificates' },
  { id: 'employment', name: 'Employment & Others' },
  { id: 'identity', name: 'Identity Proofs' },
];

function folderForDocument(doc) {
  const category = doc.category || doc.field || '';
  if (category.startsWith('profile_folder_')) return category.slice('profile_folder_'.length);
  if (category === 'profile_residential_status' || /identity|nric/i.test(category)) return 'identity';
  if (/pass(port)?|visa/i.test(category)) return 'passport';
  if (/educat/i.test(category)) return 'education';
  if (/course|certification/i.test(category)) return 'course';
  return 'employment';
}

function documentExpiry(doc, details) {
  if (doc.expiresOn) return doc.expiresOn;
  const category = doc.category || doc.field || '';
  if (/passport/i.test(category)) return details.passport_expiry_date;
  if (/work.?pass/i.test(category)) return details.work_pass_expiry_date;
  if (/identity|nric/i.test(category)) return details.identity_doc_expiry_date;
  return null;
}

function storageLabel(bytes) {
  if (bytes === 0) return '0 B';
  const [unit, divisor] = bytes >= 1024 ** 3 ? ['GB', 1024 ** 3]
    : bytes >= 1024 ** 2 ? ['MB', 1024 ** 2]
      : bytes >= 1024 ? ['KB', 1024] : ['B', 1];
  return `${(bytes / divisor).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${unit}`;
}

export function privateEmployeeDocument(file) {
  return {
    ...file,
    title: PROFILE_DOCUMENTS[file.category],
    name: file.fileName,
    downloadUrl: `/api/v1/hrms/private-files/${encodeURIComponent(file.id)}/download`,
  };
}

export default function EmployeeDocuments({ employeeId, documents, details, isAdmin, renderDocuments, onUpload }) {
  const { showToast } = useAuth();
  const [folders, setFolders] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [folderName, setFolderName] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const filePicker = useRef(null);
  const mounted = useRef(false);
  const folderEndpoint = `/api/v1/hrms/private-files/folders/${encodeURIComponent(employeeId)}`;

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    api.get(folderEndpoint, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setFolders(data.folders || []);
    }).catch(() => {
      if (!controller.signal.aborted && isAdmin) showToast('Could not load custom employee folders.', 'error');
    });
    return () => {
      mounted.current = false;
      controller.abort();
    };
  }, [folderEndpoint, isAdmin, showToast]);

  const allFolders = [...DEFAULT_FOLDERS, ...folders];
  const selectedFolder = allFolders.find(({ id }) => id === selectedId);
  const term = query.trim().toLowerCase();
  const results = documents.filter((doc) =>
    (!selectedId || folderForDocument(doc) === selectedId) &&
    (!term || [doc.title, doc.name].some((text) => text?.toLowerCase().includes(term))));
  const today = format(new Date(), 'yyyy-MM-dd');
  const stats = [
    ['Total Documents', documents.length.toLocaleString()],
    ['Storage Used', storageLabel(documents.reduce((sum, doc) => sum + (Number(doc.fileSize || doc.size) || 0), 0))],
    ['Expired', documents.filter((doc) => {
      const expires = documentExpiry(doc, details);
      return typeof expires === 'string' && /^\d{4}-\d{2}-\d{2}/.test(expires) && expires.slice(0, 10) < today;
    }).length.toLocaleString()],
  ];

  async function createFolder(event) {
    event.preventDefault();
    if (saving || !folderName.trim()) return;
    setSaving(true);
    try {
      const { data } = await api.post(folderEndpoint, { name: folderName.trim() });
      if (!data?.success || !data.folder) throw new Error(data?.message || 'Could not create the folder.');
      setFolders((current) => [...current, data.folder]);
      setFolderName(null);
      setQuery('');
      setSelectedId(data.folder.id);
    } catch (error) {
      showToast(error.response?.data?.message || error.message || 'Could not create the folder.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function uploadDocument(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !selectedFolder || uploading) return;
    if (!file.size || file.size > 20 * 1024 * 1024) {
      showToast('Choose a file up to 20 MB.', 'error');
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('category', `profile_folder_${selectedFolder.id}`);
      body.append('ownerEmployeeId', employeeId);
      const { data } = await api.post('/api/v1/hrms/private-files/upload', body, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (!data?.success || !data.file?.id) throw new Error(data?.message || 'Could not upload the document.');
      if (mounted.current) {
        onUpload(privateEmployeeDocument(data.file));
        setQuery('');
      }
    } catch (error) {
      showToast(error.response?.data?.message || error.message || 'Could not upload the document.', 'error');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="xp-employee-documents">
      <div className="xp-employee-documents-head">
        <div>
          <h3>Documents</h3>
          <p>Employee files and records</p>
          <label className="xp-employee-documents-search">
            <Search size={16} aria-hidden="true" />
            <input type="search" aria-label="Search documents" placeholder="Search Documents" value={query}
              onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>
        <dl className="xp-employee-documents-stats">
          {stats.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>

      {!selectedFolder && (
        <div className="xp-employee-documents-folders" aria-label="Document folders">
          {allFolders.filter((folder) => !term || folder.name.toLowerCase().includes(term)).map(({ id, name }) => (
            <button key={id} type="button" className="xp-employee-document-folder"
              onClick={() => { setQuery(''); setSelectedId(id); }}>
              <span className="xp-employee-document-folder-icon" aria-hidden="true" />
              <span>{name}</span>
            </button>
          ))}
          {isAdmin && !term && <button type="button" className="xp-employee-document-folder xp-employee-document-folder--new"
            onClick={() => setFolderName('')}>
            <span className="xp-employee-document-folder-icon" aria-hidden="true"><Plus size={22} /></span>
            <span>Create Folder</span>
          </button>}
        </div>
      )}

      {selectedFolder && (
        <div className="xp-employee-documents-folder-head">
          <button type="button" className="xp-employee-documents-back" onClick={() => { setSelectedId(''); setQuery(''); }}>
            <ArrowLeft size={16} aria-hidden="true" /> All folders
          </button>
          <h4>{selectedFolder.name}</h4>
          {isAdmin && (
            <>
              <input type="file" ref={filePicker} hidden onChange={uploadDocument} />
              <Button size="sm" loading={uploading} onClick={() => filePicker.current?.click()}><Upload size={15} /> Upload document</Button>
            </>
          )}
        </div>
      )}

      {(selectedFolder || term) ? (
        <div className="xp-employee-documents-results">
          {!selectedFolder && results.length > 0 && <h4>Matching documents</h4>}
          {results.length ? renderDocuments(results) : (
            <div className="xp-employee-profile-empty">
              <img src="/illustrations/Upload_documents.svg" alt="" width={210} height={166} />
              <h4>{term ? 'No matching documents' : 'This folder is empty'}</h4>
              <p>{term ? 'Try searching with a different document name.' : 'Upload a document into this folder to see it here.'}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="xp-employee-documents-results">
          <h4>Recent Uploads</h4>
          {results.length > 0 ? renderDocuments(results) : (
            <div className="xp-employee-profile-empty">
              <img src="/illustrations/Upload_documents.svg" alt="" width={210} height={166} />
              <h4>No recent uploads</h4>
              <p>Uploaded employee documents and records will appear here.</p>
            </div>
          )}
        </div>
      )}

      <Modal open={folderName !== null} onClose={saving ? undefined : () => setFolderName(null)} title="Create Folder" width={420}>
        <form className="xp-stack" onSubmit={createFolder}>
          <Input label="Folder name" placeholder="Enter folder name" value={folderName ?? ''}
            onChange={(event) => setFolderName(event.target.value)} required maxLength={80} autoFocus />
          <Button type="submit" loading={saving} disabled={!folderName?.trim()}>Create Folder</Button>
        </form>
      </Modal>
    </div>
  );
}
