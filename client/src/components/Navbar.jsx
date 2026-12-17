import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <span className="brand">
          <span className="brand-mark">✓</span> My Tasks
        </span>
        <nav className="nav-links">
          <NavLink to="/" end>Tasks</NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
        <div className="nav-user">
          <span className="nav-name">{user.name}</span>
          <button className="btn btn-ghost" onClick={handleLogout}>Log out</button>
        </div>
      </div>
    </header>
  );
}
