import React from 'react';

const AgentManagement = React.lazy(() => import('./AgentManagement'));
const ConfigManagement = React.lazy(() => import('./ConfigManagement'));
const TemplateManagement = React.lazy(() => import('./TemplateManagement'));

export default {
  routes: [
    { path: '/categraf-agents', component: AgentManagement, exact: true },
    { path: '/categraf-configs', component: ConfigManagement, exact: true },
    { path: '/categraf-templates', component: TemplateManagement, exact: true },
  ],
};
