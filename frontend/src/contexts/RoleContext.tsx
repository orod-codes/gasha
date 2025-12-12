import { createContext, useContext, useState, ReactNode } from 'react';
import { UserRole, Department } from '@/types';

interface RoleContextType {
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  getDepartment: () => Department | null;
  isAdmin: () => boolean;
  isStaff: () => boolean;
  isSuperAdmin: () => boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const RoleProvider = ({ children }: { children: ReactNode }) => {
  const [currentRole, setCurrentRole] = useState<UserRole>('super_admin');

  const getDepartment = (): Department | null => {
    if (currentRole.includes('marketing')) return 'marketing';
    if (currentRole.includes('contract')) return 'contract';
    if (currentRole.includes('technical')) return 'technical';
    return null;
  };

  const isAdmin = () => currentRole.includes('_admin') || currentRole === 'super_admin';
  const isStaff = () => currentRole.includes('_staff');
  const isSuperAdmin = () => currentRole === 'super_admin';

  return (
    <RoleContext.Provider value={{ currentRole, setCurrentRole, getDepartment, isAdmin, isStaff, isSuperAdmin }}>
      {children}
    </RoleContext.Provider>
  );
};

export const useRole = () => {
  const context = useContext(RoleContext);
  if (!context) throw new Error('useRole must be used within RoleProvider');
  return context;
};
