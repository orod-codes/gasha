import { Outlet } from 'react-router-dom';
import { CustomerNavbar } from './CustomerNavbar';

export function CustomerLayout() {
  return (
    <div className="min-h-screen bg-background">
      <CustomerNavbar />
      <main>
        <Outlet />
      </main>
      
    </div>
  );
}
