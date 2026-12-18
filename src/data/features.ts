export interface Clip { name: string; secs: string; fp: string; zoomLabel: string; alt: string }
export interface Feature {
  id: string; label: string; kicker: string; title: string; body: string; points: string[]; foot: string;
  planned?: boolean; clip?: Clip; shot?: boolean;
}
const rec = 'Recorded in v0.1.0 with made-up demo data.';

export const features: Feature[] = [
  {
    id: 'loads', label: 'Load Management', kicker: 'Load management', title: 'Every load, from draft to invoiced.',
    body: 'Create loads and follow them as a list, report, Kanban board or calendar. A new load opens beside the list.',
    points: ['Statuses and vocabulary you can rename', "Stops shown in each facility's local time", 'Search any load, customer or carrier with ⌘K'],
    foot: rec,
    clip: { name: 'load-management', secs: '8 s', fp: '100% 0%', zoomLabel: 'View the Load Management recording full screen', alt: 'Creating a new load for Bluewater Beverages; it appears at the top of the Loads list' },
  },
  {
    id: 'tendering', label: 'Tendering and Dispatch', kicker: 'Tendering and dispatch', title: 'Compare carriers, tender, dispatch.',
    body: 'See carriers with the margin at their last offer and their compliance, tender the load, record the answer, then dispatch.',
    points: ['Margin and compliance for each carrier', 'Tenders with accept, reject and expiry', 'Driver, vehicle and trailer on dispatch'],
    foot: rec,
    clip: { name: 'tendering-dispatch', secs: '10 s', fp: '30% 20%', zoomLabel: 'View the Tendering and Dispatch recording full screen', alt: 'Load L-13728 tendered to Great Plains Trucking, confirmed, then dispatched' },
  },
  {
    id: 'carriers', label: 'Carrier Management', kicker: 'Carrier management', title: 'Know which carriers you can use.',
    body: 'Keep equipment, documents and compliance for every carrier, and see it right where you tender.',
    points: ['Compliance entered by hand in v0.1.0', 'Carriers in Review need an override reason', "Blocked carriers can't be tendered"],
    foot: 'Automatic FMCSA checks are planned.', shot: true,
  },
  {
    id: 'invoicing', label: 'Invoicing', kicker: 'Invoicing', title: 'Invoices on both sides, in ERPNext.',
    body: "From a delivered load, create the customer's Sales Invoice and the carrier's Purchase Invoice as drafts in your books. Nothing to sync.",
    points: ['Sales Invoice for the customer', 'Purchase Invoice for the carrier', 'Drafts you review and submit in ERPNext'],
    foot: rec,
    clip: { name: 'billing', secs: '10 s', fp: '40% 15%', zoomLabel: 'View the Invoicing recording full screen', alt: 'Load L-13715 moves from Delivered to Invoiced with a customer invoice and a carrier bill' },
  },
  {
    id: 'assistant', label: 'AI Assistant', planned: true, kicker: 'AI assistant · Planned', title: 'An assistant that asks before it acts.',
    body: "Planned for the Vecto app. Today, AI clients such as Claude can already use Vecto's tools through Frappe's MCP server, starting every write with a preview.",
    points: ['Describe the work in a sentence', 'Preview before any change', 'Calls recorded in an audit log'],
    foot: 'Not part of v0.1.0. Design preview only.',
  },
];

export const assistantRows = [
  { k: 'You', v: 'Tender L-00022 to the best carrier', badge: 'Ask', tone: 'blue' },
  { k: 'Plan', v: 'Great Plains Trucking · $1,306', badge: 'Preview', tone: 'sig' },
  { k: 'Check', v: 'Carrier is Compliant', badge: 'OK', tone: 'green' },
  { k: 'Margin', v: '$371 · 22.1%', badge: 'OK', tone: 'green' },
  { k: 'Action', v: 'Waiting for your confirm', badge: 'Waiting', tone: 'gray' },
];
