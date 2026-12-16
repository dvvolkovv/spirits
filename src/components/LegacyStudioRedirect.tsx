import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { legacyStudioPath } from '../utils/cabinetSections';

/**
 * Прежние адреса генераторов /image-gen и /video — во вкладку Студии
 * (utils/cabinetSections.ts, legacyStudioPath) с параметрами и фрагментом.
 */
const LegacyStudioRedirect: React.FC<{ tab: 'images' | 'video' }> = ({ tab }) => {
  const { search, hash } = useLocation();
  return <Navigate to={legacyStudioPath(tab, search) + hash} replace />;
};

export default LegacyStudioRedirect;
