import { AnimatePresence, motion } from "framer-motion";
import StageProvider from "../context/StageContext";
import AuthForm from "../components/auth/AuthForm";
import CharacterStage from "../components/stage/CharacterStage";
import useMediaQuery from "../hooks/useMediaQuery";
import "./AuthPage.css";

export default function AuthPage({ mode }) {
  const isStageVisible = useMediaQuery("(min-width: 768px)");

  return (
    <StageProvider isStageVisible={isStageVisible}>
      <main className="cf-auth-page">
        {isStageVisible && <CharacterStage />}
        <section className="cf-auth-panel" aria-label="Account access">
          <div className="cf-auth-panel-top">
            <span className="cf-mobile-brand">
              <span className="cf-brand-mark" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              collab<span>flow</span>
            </span>
            <span className="cf-secure-note">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.5 7h9v7h-9z" />
              </svg>
              Secure team workspace
            </span>
          </div>
          <div className="cf-auth-panel-body">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 9 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -7 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
                <AuthForm mode={mode} />
              </motion.div>
            </AnimatePresence>
          </div>
          <footer className="cf-auth-footer">
            <span>© {new Date().getFullYear()} Collab Flow</span>
            <span>Thoughtful work happens together.</span>
          </footer>
        </section>
      </main>
    </StageProvider>
  );
}
