import { useEffect, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link, NavLink, matchPath, useLocation, useNavigate } from 'react-router-dom';
import football from '../../assets/football.png';
import { logoutUser } from '../../redux/slices/authSlice';
import '../../style/NavBarStyle.css';

function NavBar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef(null);
  const menuToggle = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const user = useSelector(state => state.auth.currentUser);
  const profilePath = user ? `/profile/${user.id}` : null;
  const profileMatch = matchPath('/profile/:userId', pathname);
  const onOwnProfile = profileMatch && Number.parseInt(profileMatch.params.userId, 10) === user?.id;
  const profileTab = new URLSearchParams(search).get('tab');
  const onCompare = Boolean(matchPath('/players/compare', pathname));
  const onPlayers = !onCompare && matchPath('/players/*', pathname);
  const onCommunity = matchPath('/users', pathname) || (profileMatch && !onOwnProfile);
  const onMyTeam = onOwnProfile && profileTab !== 'rankings' && profileTab !== 'reviews';

  useEffect(() => {
    if (!menuOpen) return;

    function handleOutsidePointer(event) {
      if (!navRef.current?.contains(event.target)) setMenuOpen(false);
    }

    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => document.removeEventListener('pointerdown', handleOutsidePointer);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    try {
      await dispatch(logoutUser()).unwrap();
      closeMenu();
      navigate('/');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleMenuKeyDown = (event) => {
    if (event.key === 'Escape' && menuOpen) {
      closeMenu();
      menuToggle.current?.focus();
    }
  };

  const handleMenuBlur = (event) => {
    if (menuOpen && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
  };

  return (
    <nav
      ref={navRef}
      className="navbar"
      aria-label="Primary"
      onKeyDown={handleMenuKeyDown}
      onBlur={handleMenuBlur}
    >
      <div className="navbar-container container">
        <Link
          to="/"
          className="navbar-logo"
          onClick={closeMenu}
          aria-label="FFRH home"
          aria-current={pathname === '/' ? 'page' : undefined}
          title="Fantasy Football Research Hub"
        >
          <span className="navbar-brand-mark"><img src={football} width={16} height={16} alt="" /></span>
          FFRH
        </Link>

        <ul className="navbar-research">
          <li>
            <Link to="/players" onClick={closeMenu} className="navbar-link" aria-current={onPlayers ? 'page' : undefined}>
              Players
            </Link>
          </li>
          <li>
            <Link to="/players/compare" onClick={closeMenu} className="navbar-link" aria-current={onCompare ? 'page' : undefined}>
              Compare
            </Link>
          </li>
          <li>
            <Link to="/users" onClick={closeMenu} className="navbar-link" aria-current={onCommunity ? 'page' : undefined}>
              Community
            </Link>
          </li>
        </ul>

        <button
          ref={menuToggle}
          type="button"
          className="ffrh-button ffrh-button--secondary navbar-account-toggle"
          onClick={() => setMenuOpen(open => !open)}
          aria-label="Toggle account menu"
          aria-expanded={menuOpen}
          aria-controls="account-navigation"
        >
          Account <span className="navbar-caret" aria-hidden="true" />
        </button>

        <ul id="account-navigation" className={`navbar-account${menuOpen ? ' is-open' : ''}`}>
          {!user ? (
            <>
              <li>
                <NavLink to="/login" end onClick={closeMenu} className="navbar-link">
                  Log in
                </NavLink>
              </li>
              <li>
                <NavLink to="/register" end onClick={closeMenu} className="ffrh-button navbar-auth-button">
                  Register
                </NavLink>
              </li>
            </>
          ) : (
            <>
              <li>
                <Link
                  to={profilePath}
                  onClick={closeMenu}
                  className="navbar-link"
                  aria-current={onMyTeam ? 'page' : undefined}
                >
                  My Team
                </Link>
              </li>
              <li>
                <Link
                  to={`${profilePath}?tab=rankings`}
                  onClick={closeMenu}
                  className="navbar-link"
                  aria-current={onOwnProfile && profileTab === 'rankings' ? 'page' : undefined}
                >
                  My Rankings
                </Link>
              </li>
              <li>
                <button type="button" className="ffrh-button ffrh-button--secondary navbar-auth-button" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}

export default NavBar;
