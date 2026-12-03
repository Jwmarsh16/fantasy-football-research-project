// src/components/home/WelcomeSection.jsx
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import '../../style/WelcomeSection.css';

const WelcomeSection = () => {
  const signedIn = useSelector((state) => state.auth.isAuthenticated);
  // Reuse the catalog loaded for the Home page's rankings.
  const players = useSelector((state) => state.player.players);
  const mahomes = players.find(player => player.position === 'QB' && player.name === 'Patrick Mahomes');
  const allen = players.find(player => player.position === 'QB' && player.name === 'Josh Allen');
  const comparisonSearch = mahomes && allen && new URLSearchParams({
    position: 'QB',
    first: String(mahomes.id),
    second: String(allen.id),
  });

  return (
    <section className="welcome-section" aria-labelledby="home-title">
      <div className="welcome-copy">
        <h1 className="home-title" id="home-title">Fantasy Football Research Hub</h1>
        <p className="home-subtitle">
          I built this full-stack portfolio project with React, Flask, and PostgreSQL.
        </p>
        <div className="welcome-actions">
          <Link className="ffrh-button" to="/players">
            Browse Players <span aria-hidden="true">→</span>
          </Link>
          {comparisonSearch && (
            <Link className="ffrh-button ffrh-button--secondary" to={`/players/compare?${comparisonSearch}`}>
              Compare Mahomes vs. Allen
            </Link>
          )}
          {!signedIn && (
            <p className="home-guest-note">
              Explore the sample catalog as a guest. <Link to="/login">Log in</Link> to save rankings.
            </p>
          )}
        </div>
      </div>
      <div className="welcome-art" aria-hidden="true" />
    </section>
  );
};

export default WelcomeSection;
