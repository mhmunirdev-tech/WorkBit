import Link from "next/link";

export function DashboardFooter() {
  return (
    <footer className="dashboard-site-footer" aria-label="WorkBit footer">
      <div className="dashboard-site-footer-brand">
        <span className="dashboard-site-footer-mark" aria-hidden="true">W</span>
        <span>
          <strong>WorkBit</strong>
          <small>Work. Complete. Earn.</small>
        </span>
      </div>
      <p>© {new Date().getFullYear()} WorkBit. Your progress, beautifully organized.</p>
      <nav aria-label="Footer navigation">
        <Link href="/support">Support</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
    </footer>
  );
}
