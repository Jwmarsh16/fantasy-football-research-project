import { useSelector } from 'react-redux';
import HomeDashboard from '../components/home/HomeDashboard';
import RankingSidebar from '../components/home/RankingSidebar';
import WelcomeSection from '../components/home/WelcomeSection';

import '../style/HomeStyle.css';

function Home() {
  const userId = useSelector(state => state.auth.isAuthenticated && state.auth.currentUser?.id);

  return (
    <main className="home-page">
      {userId ? (
        <HomeDashboard key={userId} />
      ) : (
        <>
          <WelcomeSection />
          <RankingSidebar />
        </>
      )}

      <footer className="home-footer">
        <p>Built with React, Flask, and PostgreSQL.</p>
        <a href="https://github.com/Jwmarsh16/fantasy-football-research-project">View source on GitHub</a>
      </footer>
    </main>
  );
}

export default Home;
