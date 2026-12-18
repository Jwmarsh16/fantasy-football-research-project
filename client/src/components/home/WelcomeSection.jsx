// src/components/home/WelcomeSection.jsx
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import FeaturedMatchup from './FeaturedMatchup';
import '../../style/WelcomeSection.css';

const WelcomeSection = () => {
  const signedIn = useSelector((state) => state.auth.isAuthenticated);

  return (
    <section className="welcome-section" aria-labelledby="home-title">
      <div className="welcome-copy">
        <h1 className="home-title" id="home-title">Fantasy Football Research Hub</h1>
        <p className="home-subtitle">
          Compare NFL players, build your rankings, and put together your lineup.
        </p>
        <div className="welcome-actions">
          <Link className="ffrh-button" to="/players">
            Browse Players <span aria-hidden="true">→</span>
          </Link>
        </div>
        {!signedIn && (
          <p className="home-guest-note">
            <Link to="/login">Log in</Link> to save rankings and manage your team.
          </p>
        )}
      </div>

      <FeaturedMatchup />
    </section>
  );
};

export default WelcomeSection;
