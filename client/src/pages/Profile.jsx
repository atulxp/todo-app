import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [details, setDetails] = useState({ name: user.name, email: user.email });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [detailsMsg, setDetailsMsg] = useState(null);
  const [pwMsg, setPwMsg] = useState(null);

  const saveDetails = async (e) => {
    e.preventDefault();
    setDetailsMsg(null);
    try {
      setUser(await api('/profile', { method: 'PUT', body: details }));
      setDetailsMsg({ type: 'success', text: 'Profile updated.' });
    } catch (err) {
      setDetailsMsg({ type: 'error', text: err.message });
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwMsg(null);
    if (pw.newPassword !== pw.confirm) return setPwMsg({ type: 'error', text: 'New passwords do not match.' });
    try {
      await api('/profile/password', { method: 'PUT', body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword } });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      setPwMsg({ type: 'success', text: 'Password changed.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: err.message });
    }
  };

  const Msg = ({ m }) => (m ? <div className={`alert alert-${m.type}`} role="status">{m.text}</div> : null);

  return (
    <main className="container narrow">
      <h1>Profile</h1>

      <form className="card form-card" onSubmit={saveDetails}>
        <h2>Account details</h2>
        <Msg m={detailsMsg} />
        <label>Name
          <input value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} required maxLength={60} />
        </label>
        <label>Email
          <input type="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} required />
        </label>
        <div><button className="btn btn-primary">Save changes</button></div>
      </form>

      <form className="card form-card" onSubmit={savePassword}>
        <h2>Change password</h2>
        <Msg m={pwMsg} />
        <label>Current password
          <input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required autoComplete="current-password" />
        </label>
        <label>New password
          <input type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={6} autoComplete="new-password" />
        </label>
        <label>Confirm new password
          <input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required minLength={6} autoComplete="new-password" />
        </label>
        <div><button className="btn btn-primary">Update password</button></div>
      </form>
    </main>
  );
}
