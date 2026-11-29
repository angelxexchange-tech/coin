'use client';
import { createContext, useContext } from 'react';

// Provided by the admin shell: { admin: { email, role, isAdmin }, summary, refreshQueue, health }
export const AdminContext = createContext(null);

export const useAdmin = () => useContext(AdminContext);
