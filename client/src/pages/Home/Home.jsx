import "./Home.css";
import { Link, useOutletContext } from "react-router-dom";

import WelcomeBanner from "../../components/Dashboard/WelcomeBanner/WelcomeBanner";
import StatsCards from "../../components/Dashboard/StatsCards/StatsCards";
import RecentProjects from "../../components/Dashboard/RecentProjects/RecentProjects";
import RecentTasks from "../../components/Dashboard/RecentTasks/RecentTasks";

const Home = () => {
  const { currentUser } = useOutletContext();

  return (
    <div className="home-page">

      <WelcomeBanner user={currentUser} />

      <nav className="home-quick-actions" aria-label="Quick actions">
        <Link to="/projects">
          <span>Projects</span>
          <strong>Open workspace</strong>
        </Link>
        <Link to="/tasks">
          <span>Tasks</span>
          <strong>Review workflow</strong>
        </Link>
        <Link to="/team">
          <span>Team</span>
          <strong>View collaborators</strong>
        </Link>
      </nav>

      <StatsCards />

      <div className="home-lists">
        <RecentProjects />
        <RecentTasks />
      </div>

    </div>
  );
};

export default Home;