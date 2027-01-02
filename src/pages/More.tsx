import { Link } from 'react-router-dom'
import { Activity, BarChart3, ScrollText, ChevronRight, CircleUserRound, Clapperboard, ClipboardList, Gift, Landmark, Newspaper, HeartHandshake, Medal, ShieldCheck, ShoppingBag, Trophy, Users, UsersRound, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useFlag } from '../hooks/useFlag'
import LogoutButton from '../components/LogoutButton'
import InstallSharePanel from '../components/InstallSharePanel'

type Item = { to: string; title: string; sub?: string; icon: LucideIcon; gate?: 'shop' | 'community' | 'competitions'; soon?: 'tv' | 'membership'; admin?: boolean }

const SECTIONS: Array<{ title: string; items: Item[] }> = [
  {
    title: 'The club',
    items: [
      { to: '/competitions', title: 'Competitions', sub: 'League & cups', icon: Medal, gate: 'competitions' },
      { to: '/results', title: 'Results', icon: Trophy },
      { to: '/squad', title: 'Squad', icon: Users },
      { to: '/women', title: 'Ekhaya Women', sub: 'The Cowgirls', icon: UsersRound },
      { to: '/club', title: 'Club & honours', sub: 'Trophy cabinet', icon: Landmark },
    ],
  },
  {
    title: 'Watch & read',
    items: [
      { to: '/news', title: 'News', icon: Newspaper },
      { to: '/tv', title: 'Ekhaya TV', sub: 'Videos & live', icon: Clapperboard, soon: 'tv' },
    ],
  },
  {
    title: 'Shop & fans',
    items: [
      { to: '/shop', title: 'Club Shop', sub: 'Kits & merchandise', icon: ShoppingBag, gate: 'shop' },
      { to: '/fanzone', title: 'Fan Zone', sub: 'Predictor — win a prize', icon: Gift },
      { to: '/community', title: 'Fan Family', sub: 'Branches & invites', icon: HeartHandshake, gate: 'community' },
      { to: '/membership', title: 'Membership', icon: ShieldCheck, soon: 'membership' },
      { to: '/profile', title: 'Fan Profile', icon: CircleUserRound },
    ],
  },
]

function Row({ item, membershipOpen, tvOpen }: { item: Item; membershipOpen: boolean; tvOpen: boolean }) {
  const soon = (item.soon === 'membership' && !membershipOpen) || (item.soon === 'tv' && !tvOpen)
  return (
    <Link to={item.to} className="menu-row">
      <span className={`menu-chip${item.admin ? ' admin' : ''}`}><item.icon size={19} aria-hidden="true" /></span>
      <span className="menu-text">
        <b>{item.title}{soon && <span className="menu-soon">Soon</span>}</b>
        {item.sub && <small>{item.sub}</small>}
      </span>
      <ChevronRight className="arrow" size={18} aria-hidden="true" />
    </Link>
  )
}

export default function More() {
  const { role } = useAuth()
  const canManage = role === 'admin' || role === 'superadmin'
  const fanFamily = useFlag('fanFamily')
  const competitions = useFlag('competitions')
  const membershipOpen = useFlag('membershipPayments')
  const tvOpen = useFlag('ekhayaTv')
  const shopOpen = useFlag('clubShop') || canManage

  const allow = (item: Item) =>
    (item.gate !== 'shop' || shopOpen) &&
    (item.gate !== 'community' || fanFamily) &&
    (item.gate !== 'competitions' || competitions)

  const adminItems: Item[] = [
    ...(role === 'superadmin' ? [{ to: '/sales', title: 'Sales dashboard', sub: 'Jersey orders', icon: BarChart3, admin: true } as Item] : []),
    ...(role === 'superadmin' ? [{ to: '/activity-log', title: 'Activity log', sub: 'Who changed what', icon: ScrollText, admin: true } as Item] : []),
    ...(canManage ? [{ to: '/health', title: 'App health', sub: 'Switches & errors', icon: Activity, admin: true } as Item] : []),
    ...(canManage ? [{ to: '/admin', title: 'Admin', sub: 'Manage the app', icon: ClipboardList, admin: true } as Item] : []),
  ]

  return (
    <div className="more-page">
      {SECTIONS.map((section) => {
        const rows = section.items.filter(allow)
        if (!rows.length) return null
        return (
          <section key={section.title} className="menu-section">
            <h2 className="menu-section-title">{section.title}</h2>
            <div className="menu-group">
              {rows.map((item) => <Row key={item.to} item={item} membershipOpen={membershipOpen} tvOpen={tvOpen} />)}
            </div>
          </section>
        )
      })}

      {adminItems.length > 0 && (
        <section className="menu-section">
          <h2 className="menu-section-title">Management</h2>
          <div className="menu-group">
            {adminItems.map((item) => <Row key={item.to} item={item} membershipOpen={membershipOpen} tvOpen={tvOpen} />)}
          </div>
        </section>
      )}

      <section className="menu-section">
        <h2 className="menu-section-title">Invite a fan</h2>
        <InstallSharePanel compact />
      </section>

      <div className="more-footer">
        <LogoutButton />
        <p className="legal-links"><a href="/privacy.html" target="_blank" rel="noreferrer">Privacy Policy</a> · <a href="/terms.html" target="_blank" rel="noreferrer">Terms</a> · <a href="/delete-account.html" target="_blank" rel="noreferrer">Delete your account</a></p>
        <p className="legal-links"><a href="mailto:ekhayafootballclub1@gmail.com">Contact support</a> · <a href="tel:+265983333372">0983 333 372</a></p>
        <p className="app-version">Version {__APP_BUILD__}</p>
      </div>
    </div>
  )
}
