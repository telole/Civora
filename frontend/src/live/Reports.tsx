import type { LiveUser } from './api';
import { Directory } from './ReportDirectory';
import { Create, Single } from './ReportFlow';
import './Reports.css';

type Props = { route: string; user: LiveUser | null };

export default function Reports({ route, user }: Props) {
  const [path, search] = route.split('?');
  const key = [user?.id || 'public', route].join(':');
  if (path === 'lapor' && user?.role === 'warga') return <Create key={key} user={user}/>;
  if (path.startsWith('laporan/') && path !== 'laporan/saya' && path !== 'laporan/pantau') {
    const id = path.slice(8);
    if (!/^CVR-[a-z0-9_-]+$/i.test(id)) return <div className="container">Kode laporan tidak valid.</div>;
    const initialAction = new URLSearchParams(search).get('action') || '';
    return <Single key={key} user={user} id={id} initialAction={initialAction}/>;
  }
  return <Directory route={route} user={user} key={key}/>;
}
