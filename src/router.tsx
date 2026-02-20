import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from './ui/AppShell';
import { DocsLayout } from './ui/DocsLayout';
import { MarketsPage } from './pages/MarketsPage';
import { MarketDetailPage } from './pages/MarketDetailPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { OraclePage } from './pages/OraclePage';
import { GasStationPage } from './pages/GasStationPage';
import { SchedulerPage } from './pages/SchedulerPage';
import { DebugPage } from './pages/DebugPage';
import { ExtrasPage } from './pages/ExtrasPage';
import { DocsPage, DocsIndex, DocViewer } from './pages/DocsPage';
import { StorybookPage, StorybookIndex, StoryViewer } from './pages/StorybookPage';
import { StorybookLayout } from './ui/StorybookLayout';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/markets" replace /> },
      { path: 'markets', element: <MarketsPage /> },
      { path: 'markets/:marketId', element: <MarketDetailPage /> },
      { path: 'portfolio', element: <PortfolioPage /> },
      { path: 'portfolio/:address', element: <PortfolioPage /> },
      { path: 'oracle', element: <OraclePage /> },
      { path: 'gas', element: <GasStationPage /> },
      { path: 'scheduler', element: <SchedulerPage /> },
      { path: 'debug', element: <DebugPage /> },
      { path: 'extras', element: <ExtrasPage /> },
    ],
  },
  {
    path: '/docs',
    element: <DocsLayout />,
    children: [
      {
        element: <DocsPage />,
        children: [
          { index: true, element: <DocsIndex /> },
          { path: ':slug', element: <DocViewer /> },
        ],
      },
    ],
  },
  {
    path: '/storybook',
    element: <StorybookLayout />,
    children: [
      {
        element: <StorybookPage />,
        children: [
          { index: true, element: <StorybookIndex /> },
          { path: ':slug', element: <StoryViewer /> },
        ],
      },
    ],
  },
]);
