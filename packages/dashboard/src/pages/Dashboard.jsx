import { Link } from 'react-router-dom';

const highlights = [
  { number: '01', title: 'Review health content', text: 'Create and maintain accurate, reviewed information for the communities you serve.', to: '/content', action: 'Open content', tone: 'mint' },
  { number: '02', title: 'Support user questions', text: 'Keep incoming questions moving and provide thoughtful, timely responses.', to: '/questions', action: 'Open questions', tone: 'blue' },
  { number: '03', title: 'Manage the workspace', text: 'Maintain categories, languages, staff access, and a clear record of changes.', to: '/categories', action: 'Explore workspace', tone: 'peach' },
];

export default function Dashboard() {
  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">TENALINK ADMINISTRATION</p>
          <h1>Good work starts with<br /><span>a clear view.</span></h1>
          <p className="welcome-copy">A shared space for the people bringing trusted, multilingual health information to more communities.</p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-card"><span className="art-spark">✳</span><span className="art-line line-long" /><span className="art-line" /><div className="art-check">✓</div></div>
          <span className="art-leaf leaf-one">✦</span><span className="art-leaf leaf-two">✧</span>
        </div>
      </section>

      <section className="section-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h2>Make a difference, one step at a time</h2></div><span className="section-rule" /></section>
      <section className="quick-grid" aria-label="Dashboard areas">
        {highlights.map(item => (
          <article className={`quick-card tone-${item.tone}`} key={item.number}>
            <div className="quick-card-top"><span className="card-number">{item.number}</span><span className="card-arrow" aria-hidden="true">↗</span></div>
            <h3>{item.title}</h3><p>{item.text}</p><Link to={item.to} className="text-link">{item.action}<span aria-hidden="true"> →</span></Link>
          </article>
        ))}
      </section>

      <section className="principle-banner"><span className="principle-icon" aria-hidden="true">♡</span><div><p className="principle-label">OUR SHARED PRINCIPLE</p><p className="principle-text">Clear information. Respectful support. <span>Every language matters.</span></p></div><span className="banner-decoration" aria-hidden="true">✳</span></section>
    </div>
  );
}
