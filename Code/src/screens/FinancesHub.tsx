import {
  ArrowDownLeft, ArrowUpRight, ClipboardList, Contact, FileInput, FilePlus, FileText, FileUp, LayoutDashboard, ListFilter,
  PieChart, PiggyBank, Sigma, Truck, UserRound, Users,
} from 'lucide-react';
import HubPage from '../components/HubPage';

export default function FinancesHub() {
  return (
    <HubPage
      title="Finances"
      sections={[
        {
          title: 'Overview',
          tools: [
            { to: '/finances/overview', label: 'Overview', Icon: LayoutDashboard, subtitle: 'Income, expenses and what is owed', description: 'Income, expenses and net for a date range, what customers owe you and what you owe suppliers, and a month-by-month chart.' },
          ],
        },
        {
          title: 'Money in and out',
          tools: [
            { to: '/budget?view=expense', label: 'Expenses', Icon: ArrowUpRight, subtitle: 'What you spend', description: 'Every purchase and running cost: stock, plants, equipment and supplies you bought, plus any expense you add by hand, with the aquarium it belongs to.' },
            { to: '/budget?view=income', label: 'Incomes', Icon: ArrowDownLeft, subtitle: 'What comes back', description: 'Money coming in, such as fish, plants or equipment you sold, with the aquarium it belongs to.' },
            { to: '/finances/import', label: 'Import spending', Icon: FileUp, subtitle: 'From a bank statement', description: 'Read a CSV or Excel statement from your bank, check each line and its category, then save. Lines already booked are skipped, and an import can be undone.' },
            { to: '/finances/rules', label: 'Category rules', Icon: ListFilter, subtitle: 'Sort imported lines', description: 'Rules that give an imported statement line its category from the text in its description.' },
            { to: '/finances/budgets', label: 'Budgets', Icon: PiggyBank, subtitle: 'Monthly limits per category', description: 'Set a monthly budget for each expense category and see how much is used, compare two months, spot recurring costs, and export or print.' },
          ],
        },
        {
          title: 'Invoices',
          tools: [
            { to: '/invoices?direction=sale', label: 'Sales invoices', Icon: FileText, subtitle: 'Invoices to customers', description: 'Invoices you issue to customers, with their status. Mark them paid, and attach a scan or file.' },
            { to: '/invoices?direction=purchase', label: 'Purchase invoices', Icon: FileInput, subtitle: 'Invoices from suppliers', description: 'Invoices from suppliers, with their status and warranty dates. Mark them paid, and attach a scan or file.' },
            { to: '/finances/invoices/new', label: 'New invoice', Icon: FilePlus, subtitle: 'Make one to print', description: 'Make a sales invoice from lines, with discount, tax and a live preview, then save it and print it or save it as a PDF.' },
            { to: '/finances/profile', label: 'Your details', Icon: Contact, subtitle: 'Shown on your invoices', description: 'Your name, address, logo, payment details and invoice number prefix, as they appear on the invoices you make.' },
          ],
        },
        {
          title: 'Contacts',
          tools: [
            { to: '/suppliers', label: 'Suppliers', Icon: Truck, subtitle: 'Shops you buy from', description: 'The shops and retailers you buy from: address, phone, website and contact. A supplier still used by a record is hidden instead of deleted.' },
            { to: '/customers', label: 'Customers', Icon: Users, subtitle: 'People you sell to', description: 'The people and shops you sell to: address, phone, website and contact. A customer still used by a record is hidden instead of deleted.' },
          ],
        },
        {
          title: 'Reports',
          tools: [
            { to: '/finances/reports?party=supplier', label: 'Supplier report', Icon: ClipboardList, subtitle: 'Spending and invoices per supplier', description: 'For one supplier: what you spent, invoiced, paid and still owe, with the money entries and invoices behind them.' },
            { to: '/finances/reports?party=customer', label: 'Customer report', Icon: UserRound, subtitle: 'Sales and invoices per customer', description: 'For one customer: what they paid, were invoiced and still owe, with the money entries and invoices behind them.' },
            { to: '/budget?view=distribution', label: 'Distribution', Icon: PieChart, subtitle: 'Where the money goes', description: 'How your spending splits across categories, for one aquarium or all of them.' },
            { to: '/budget?view=totals', label: 'Totals', Icon: Sigma, subtitle: 'Totals by month, year and supplier', description: 'Your spending and income added up by month, by year and by supplier.' },
          ],
        },
      ]}
    />
  );
}
