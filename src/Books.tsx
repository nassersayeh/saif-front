import Format, { clearLocalBooks } from "./Format";
import Opening from "./Opening";
import { useRef, useEffect, useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
	Trash2,
	ArchiveRestore,
	LayoutDashboard,
	Package,
	Warehouse,
	FilePlus,
	Receipt,
	ShoppingCart,
	Users,
	Truck,
	ArrowDownLeft,
	ArrowUpRight,
	CalendarClock,
	Landmark,
	Undo2,
	Wallet,
	CreditCard,
	ChartColumn,
	History,
	Settings,
	PanelRight,
	Moon,
	Sun,
	LogOut,
	ShieldCheck,
	Plus,
	X,
	TrendingUp,
} from "lucide-react";
import {
	ResponsiveContainer,
	AreaChart,
	Area,
	XAxis,
	YAxis,
	Tooltip,
	CartesianGrid,
	Legend,
} from "recharts";
import { actions, names, load, api, amount, sum, type Row } from "./shared";
import Table, { Barcode, Print, titles, show } from "./Table";
import Editor from "./Editor";
import { cols, model } from "./model";
const icons = [
	LayoutDashboard,
	Package,
	Warehouse,
	FilePlus,
	Receipt,
	ShoppingCart,
	Users,
	Truck,
	ArrowDownLeft,
	ArrowUpRight,
	CalendarClock,
	Landmark,
	Undo2,
	Wallet,
	CreditCard,
	ChartColumn,
	History,
	Settings,
];
function Metrics({ values, currency }: any) {
	return (
		<div className="metrics">
			{Object.entries(values).map(([k, n]: any) => (
				<article className="card" key={k}>
					<small>{k}</small>
					<h2>
						{typeof n === "string" ? n : amount(n)}{" "}
						<small>{typeof n === "number" ? currency : ""}</small>
					</h2>
				</article>
			))}
		</div>
	);
}
function Dashboard({ m, today, cfg, open }: any) {
	const [tab, select] = useState(0);
	const { data: d, plans, sales } = m;
	const tabs = [
		"المبيعات",
		"الإيراد والمصاريف",
		"الأرباح",
		"التدفق النقدي",
		"طرق الدفع",
		"الأكثر مبيعًا",
		"الأداء الشهري",
	];
	const series = [
		["revenue"],
		["revenue", "expenses"],
		["gross", "net"],
		["flow"],
		["amount"],
		["qty"],
		["revenue", "net", "expenses"],
	][tab];
	const seriesData = [
		m.daily,
		m.daily,
		m.daily,
		m.daily,
		m.methods,
		m.top.slice(0, 10),
		m.monthly,
	][tab];
	const due = (test: (d: string) => boolean) =>
		sum(
			plans.filter((p: Row) => test(p.due)),
			"remaining",
		);
	const bills = (date: string) =>
		sum(
			sales
				.filter((b: Row) => b.date.startsWith(date))
				.map((b: Row) => ({ net: b.total - b.refund })),
			"net",
		);
	return (
		<>
			<Metrics
				currency={cfg.currency}
				values={{
					"الكاش المتاح الآن": m.position.cashNow,
					"رصيد البنوك": m.position.bankNow,
					"كمية البضاعة": String(m.position.qty),
					"قيمة البضاعة بالتكلفة": m.position.value,
					"مبيعات اليوم": bills(today),
					"مبيعات الشهر": bills(today.slice(0, 7)),
					"مجمل الربح": m.gross,
					"صافي الربح": m.net,
				}}
			/>
			<div className="split">
				<section className="card">
					<header>
						<h3>
							<TrendingUp />
							الأداء المالي
						</h3>
						<select value={tab} onChange={(e) => select(+e.target.value)}>
							{tabs.map((t, i) => (
								<option key={t} value={i}>
									{t}
								</option>
							))}
						</select>
					</header>
					{seriesData.length ? (
						<div dir="ltr">
							<ResponsiveContainer width="100%" height={280}>
								<AreaChart
									data={seriesData.map((r: Row) => ({
										...r,
										...Object.fromEntries(
											series.map((k) => [k, r[k] / (k === "qty" ? 1 : 100)]),
										),
									}))}
								>
									<CartesianGrid vertical={false} strokeDasharray="4 5" />
									<XAxis dataKey="name" />
									<YAxis />
									<Tooltip />
									<Legend />
									{series.map((k, i) => (
										<Area
											key={k}
											dot
											name={titles[k]}
											type="monotone"
											strokeWidth={3}
											stroke={["#08a681", "#6385dc", "#f69e40"][i]}
											fillOpacity={0.12}
											fill={["#08a681", "#6385dc", "#f69e40"][i]}
											dataKey={k}
										/>
									))}
								</AreaChart>
							</ResponsiveContainer>
						</div>
					) : (
						<p className="p-16 text-center">
							ستظهر البيانات بعد ترحيل العمليات
						</p>
					)}
				</section>
				<section className="card">
					<h3>أعلى ذمم الزبائن</h3>
					<Table
						rows={[...d.customer]
							.sort((a, b) => b.balance - a.balance)
							.slice(0, 5)}
						cols="name balance"
						tools={false}
						open={open}
					/>
				</section>
			</div>
			<Metrics
				currency={cfg.currency}
				values={{
					"صافي المبيعات": m.revenue,
					المشتريات:
						sum(d.purchase, "total") -
						sum(
							d.return.filter((a: Row) => a.status === "purchase"),
							"total",
						),
					"ذمم الزبائن": sum(d.customer, "balance"),
					"ذمم الموردين": sum(d.supplier, "payable"),
					"دفعات مقدمة للموردين": sum(d.supplier, "supplierCredit"),
					"المحصّل من الزبائن":
						-sum(
							d.journal.filter(
								(r: Row) =>
									r.kind === "cancelReceipt" && m.cash.includes(r.account),
							),
							"credit",
						) +
						sum(
							d.journal.filter(
								(r: Row) =>
									m.cash.includes(r.account) &&
									["sale", "receipt", "check"].includes(r.kind),
							),
							"debit",
						),
					"الأقساط المتبقية": sum(plans, "remaining"),
					"مستحقة اليوم": due((x) => x === today),
					متأخرة: due((x) => x < today),
					"شيكات مستحقة": sum(
						d.cheque.filter(
							(r: Row) => ["معلق", "مودع"].includes(r.status) && r.due <= today,
						),
						"amount",
					),
					"شيكات مرتجعة": sum(
						d.cheque.filter((r: Row) => r.status === "مرتجع"),
						"amount",
					),
					"رأس المال النقدي الافتتاحي": m.position.initialCash,
					"قيمة البيع": sum(d.stock, "saleValue"),
					الأصناف: String(d.product.filter((p: Row) => !p.archived).length),
					الزبائن: String(d.customer.filter((p: Row) => !p.archived).length),
					"فواتير المبيعات": String(
						d.sale.filter((p: Row) => !p.cancelled).length,
					),
					"قرب النفاد": String(m.low.length),
				}}
			/>
			<div className="split">
				<div className="card">
					<h3>آخر العمليات المالية</h3>
					<Table
						tools={false}
						rows={d.journal.filter((l: Row) => l.debit).slice(0, 6)}
						cols="date kind account debit"
					/>
				</div>
				<div className="card">
					<h3>الأكثر مبيعًا</h3>
					<Table tools={false} rows={m.top.slice(0, 6)} cols="name qty" />
				</div>
			</div>
		</>
	);
}
export default function Books({ user }: { user: string }) {
	const { pathname } = useLocation(),
		nav = useNavigate();
	const k = pathname.slice(1) || "home";
	const [history, showHistory] = useState(false);
	const [saving, setSaving] = useState(false);
	const [start, from] = useState(""),
		[end, to] = useState("");
	const [dark, theme] = useState(localStorage.theme === "dark"),
		[small, collapse] = useState(innerWidth < 850),
		[modal, edit] = useState<Row | null>(null),
		[detail, view] = useState<Row | null>(null),
		[toast, msg] = useState(""),
		[range, setRange] = useState(["", ""]),
		[report, choose] = useState("ملخص السيولة والمخزون"),
		[labels, printLabels] = useState(false);
	const query = useQuery({
		queryKey: ["books"],
		queryFn: load,
		refetchInterval: 30000,
	});
	const { rows = [], accounts = [], today = "" } = query.data || {};
	const cfg = {
		name: "السيف للمحاسبة",
		currency: "₪",
		zone: "Asia/Hebron",
		width: 50,
		height: 30,
		...rows.find((r: Row) => r.k === "settings"),
	};
	const m = useMemo(
		() => model(rows, accounts, today, range[0], range[1]),
		[range, rows, today, accounts],
	);
	const { data: d } = m;
	function open(r: Row) {
		from("");
		to("");
		if (r.k === "installment") r = m.byId.get(r.id)!;
		if (r) view(r);
	}
	useEffect(() => {
		if (!("BroadcastChannel" in window)) return;
		const channel = new BroadcastChannel("saif-format");
		channel.onmessage = (e) => {
			if (e.data === "reset") clearLocalBooks();
		};
		return () => channel.close();
	}, []);
	const pendingSale = useRef<Row | null>(null);
	function form(kind: string, source?: Row) {
		edit({ kind, source });
	}
	useEffect(() => {
		if (!k) return;
		edit(null);
		view(k === "sale" ? pendingSale.current : null);
		pendingSale.current = null;
		setRange(["", ""]);
		printLabels(false);
		showHistory(false);
		scrollTo(0, 0);
	}, [k]);
	useEffect(() => {
		document.documentElement.classList.toggle("dark", dark);
		localStorage.theme = dark ? "dark" : "light";
	}, [dark]);
	useEffect(() => {
		function keys(e: KeyboardEvent) {
			if (document.querySelector("dialog[open]")) return;
			if (e.key === "Escape") {
				if (modal) edit(null);
				else view(null);
			}
			if (e.key === "F2") nav("/new");
			if (e.key === "F4") document.getElementById("scan")?.focus();
			if (e.key === "F7") edit({ kind: "product" });
			if (e.key === "F3") {
				e.preventDefault();
				document.getElementById("search")?.focus();
			}
		}
		addEventListener("keydown", keys);
		return () => removeEventListener("keydown", keys);
	}, [modal, nav]);
	if (query.isPending)
		return <div className="animate-pulse m-8 h-64 bg-slate-200" />;
	if (query.isError)
		return (
			<button type="button" onClick={() => query.refetch()}>
				تعذر التحميل · إعادة المحاولة
			</button>
		);
	if (!rows.some((r: Row) => r.k === "capital" || r.k === "journal"))
		return (
			<Opening
				currency={cfg.currency}
				done={async () => {
					nav("/", { replace: true });
					await query.refetch();
				}}
			/>
		);
	const editor = {
		rows,
		cfg,
		today,
		refresh: query.refetch,
		close: () => edit(null),
		done: async (r: Row) => {
			const fresh = await query.refetch();
			edit(null);
			view(null);
			msg("حُفظت العملية بنجاح");
			setTimeout(() => msg(""), 2600);

			const record = fresh.data.rows.find(
				(a: Row) => a.id === r.key && a.k === r.kind,
			);
			if (k === "new" && r.kind === "sale") {
				pendingSale.current = record;
				nav("/sale");
			} else if (record && r.kind !== "settings") open(record);
		},
	};
	function preset(n: number) {
		const date = new Date(today);
		if (n === 1) date.setUTCDate(date.getUTCDate() - 1);
		if (n === 2)
			date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 1) % 7));
		if (n === 3) date.setUTCDate(1);
		if (n === 4) date.setUTCMonth(0, 1);
		const start = date.toISOString().slice(0, 10);
		setRange(n === 5 ? ["", ""] : [start, n === 1 ? start : today]);
	}
	const r = detail || {},
		bill = ["sale", "purchase"].includes(r.k),
		party = ["supplier", "customer"].includes(r.k),
		prod = r.k === "product";
	const within = (a: Row) =>
		(!start || a.date >= start) && (!end || a.date <= end);
	let running = 0;
	const statement = party
		? m.ledger
				.filter(
					(l) =>
						l.partyId === r.id &&
						(r.k === "customer"
							? l.account === "الزبائن"
							: ["الموردون", "دفعات مقدمة"].includes(l.account)),
				)
				.sort(
					(a, b) => a.date.localeCompare(b.date) || Number(a.id) - Number(b.id),
				)
				.map((l) => {
					running += l.value * (r.k === "customer" ? 1 : -1);
					return { ...l, balance: running };
				})
				.filter(within)
		: [];
	const related = rows.filter(
		(a: Row) =>
			within(a) &&
			(a.ref === r.id || a.party === r.id) &&
			[
				"sale",
				"purchase",
				"receipt",
				"voucher",
				"return",
				"cancel",
				"cheque",
			].includes(a.k),
	);
	const activity = m.activity.filter((a) => a.id === r.id);
	const invoices = ["sale", "purchase"].includes(k);
	const vouchers = ["receipt", "voucher"].includes(k);
	const managed =
		vouchers ||
		invoices ||
		["product", "stock", "supplier", "customer"].includes(k);
	const hidden = (a: Row) => Boolean(a.archived || a.cancelled);
	const rowAction = (a: Row) => {
		const invoice = ["sale", "purchase"].includes(a.k);
		if (a.cancelled) return <span className="pill">ملغاة</span>;
		const voucher = ["receipt", "voucher"].includes(a.k);
		const product = a.k === "product";
		const label = voucher
			? a.k === "receipt"
				? "حذف سند القبض"
				: "حذف سند الصرف"
			: product
				? "حذف الصنف وكميته نهائيًا"
				: a.archived
					? "استعادة"
					: invoice
						? "حذف وإلغاء الفاتورة"
						: "حذف وأرشفة";
		const title = label + " " + (invoice || voucher ? a.id : a.name);
		return (
			<button
				type="button"
				title={title}
				aria-label={title}
				className={!product && a.archived ? "restoreRecord" : "deleteRecord"}
				disabled={saving}
				onClick={async (e) => {
					e.stopPropagation();
					if (invoice) {
						form("cancel", a);
						return;
					}
					const used = new Map<string, number>();
					let returned = 0;
					if (voucher)
						for (const allocation of a.allocations || []) {
							const bill = rows.find(
								(b: Row) =>
									b.k === (a.k === "receipt" ? "sale" : "purchase") &&
									b.id === allocation.id,
							);
							if (!bill) continue;
							const available =
								bill.paid -
								(bill.total - bill.refund - bill.remaining) -
								(bill.matchedRefunds || 0) -
								(used.get(bill.id) || 0);
							const covered = Math.max(
								0,
								Math.min(available, allocation.amount),
							);
							used.set(bill.id, (used.get(bill.id) || 0) + covered);
							returned += covered;
						}
					const reversal = a.amount - returned;
					if (
						!confirm(
							voucher
								? `${title} · ${a.name}؟
${returned ? `تم ردّ ${amount(returned)} ${cfg.currency} سابقًا.` : ""}
${!reversal ? "سيُلغى السند فقط، دون أي حركة جديدة على الصندوق أو الذمم." : `${a.k === "receipt" ? "سيُخصم من" : "سيُعاد إلى"} الحساب الأصلي ${amount(reversal)} ${cfg.currency}. ${a.ref ? "سيُحدّث رصيد الطرف." : "سيُعكس المصروف المرتبط بالسند."}`}
سيبقى السند ضمن السندات الملغاة.`
								: product
									? `${title}؟
الكمية التي ستُحذف: ${a.stock} ${a.unit || ""}
ستُسجّل كلفة الرصيد ${amount(a.value)} ${cfg.currency} كمصروف شطب مخزون.
ستبقى الفواتير والذمم السابقة. لا يمكن التراجع عن الحذف.`
									: title +
										"؟" +
										(a.archived
											? ""
											: " سيختفي من القائمة النشطة مع حفظ سجله وأرصدته وإمكانية استعادته."),
						)
					)
						return;
					setSaving(true);
					try {
						await api(
							"records",
							{
								kind: voucher
									? a.k === "receipt"
										? "cancelReceipt"
										: "cancelVoucher"
									: product
										? "deleteProduct"
										: a.archived
											? "restore"
											: "archive",
								...(voucher
									? { amount: a.amount, expectedReversal: reversal }
									: {}),
								...(product
									? {
											expectedStock: a.stock,
											expectedValue: a.value,
											name: a.name,
											barcode: a.barcode,
										}
									: {}),
								status: a.k,
								id: a.id,
							},
							crypto.randomUUID(),
						);
						await query.refetch();
						view(null);
						msg(
							voucher
								? reversal
									? "تم إلغاء السند وعكس المبلغ المتبقي"
									: "تم إلغاء السند دون حركة مالية جديدة"
								: product
									? "تم حذف الصنف وكميته"
									: a.archived
										? "تمت الاستعادة"
										: "تمت الأرشفة",
						);
						setTimeout(() => msg(""), 2600);
					} catch (error) {
						alert(error instanceof Error ? error.message : "تعذّر الحفظ");
					} finally {
						setSaving(false);
					}
				}}
			>
				{!product && a.archived ? <ArchiveRestore /> : <Trash2 />}
			</button>
		);
	};
	const current =
		k === "report"
			? m.reports[report]
			: {
					rows: managed ? d[k].filter((a: Row) => hidden(a) === history) : d[k],
					cols: cols[k],
				};
	const label = (p: Row) => (
		<div
			className="label"
			key={p.id}
			style={{ width: `${cfg.width}mm`, height: `${cfg.height}mm` }}
		>
			<b>{p.name}</b>
			<Barcode code={p.barcode} />
		</div>
	);
	const brand = (
		<div className="brand">
			{cfg.image ? <img width="40" src={cfg.image} alt="" /> : <ShieldCheck />}
			{cfg.name}
		</div>
	);
	return (
		<div className={small ? "app small" : "app"}>
			<aside>
				{brand}
				{Object.keys(names).map((id, i) => {
					const Icon = icons[i];
					return (
						<NavLink
							key={id}
							title={names[id]}
							to={`/${id === "home" ? "" : id}`}
							onClick={() => {
								if (innerWidth < 850) collapse(true);
							}}
						>
							<Icon />
							<span>{names[id]}</span>
						</NavLink>
					);
				})}
			</aside>
			<main className={r.id ? "behind" : ""}>
				<header className="top">
					<button type="button" onClick={() => collapse(!small)}>
						<PanelRight />
					</button>
					<b>{names[k]}</b>
					<div className="grow" />
					<button type="button" onClick={() => theme(!dark)}>
						{dark ? <Sun /> : <Moon />}
					</button>
					<span>{user}</span>
					<button
						type="button"
						title="خروج"
						onClick={async () => {
							if (confirm("تسجيل الخروج؟")) {
								await api("logout", {});
								sessionStorage.clear();
								location.replace("/");
							}
						}}
					>
						<LogOut />
					</button>
				</header>
				<div className="content">
					<header>
						<h2>{names[k]}</h2>
						{k === "home" && <Format user={user} />}
						{[
							"product",
							"stock",
							"customer",
							"supplier",
							"purchase",
							"receipt",
							"voucher",
							"expense",
							"account",
							"sale",
							"home",
						].includes(k) && (
							<button
								type="button"
								className="primary"
								onClick={() =>
									["sale", "home"].includes(k)
										? nav("/new")
										: form(k === "stock" ? "product" : k)
								}
							>
								<Plus />
								{["sale", "home"].includes(k) ? "فاتورة مبيعات" : "إضافة"}
							</button>
						)}
						{k === "product" && (
							<button type="button" onClick={() => printLabels(!labels)}>
								ملصقات الباركود
							</button>
						)}
						{k === "account" && (
							<>
								<button type="button" onClick={() => form("transfer")}>
									تحويل
								</button>
								<button type="button" onClick={() => form("reconcile")}>
									جرد الصندوق
								</button>
							</>
						)}
						{k === "return" && (
							<>
								<button type="button" onClick={() => nav("/sale")}>
									إرجاع من المبيعات
								</button>
								<button type="button" onClick={() => nav("/purchase")}>
									إرجاع من المشتريات
								</button>
							</>
						)}
					</header>
					{![
						"product",
						"stock",
						"new",
						"settings",
						"customer",
						"supplier",
					].includes(k) && (
						<header className="filters">
							{["اليوم", "أمس", "الأسبوع", "الشهر", "السنة", "الكل"].map(
								(s, i) => (
									<button type="button" key={s} onClick={() => preset(i)}>
										{s}
									</button>
								),
							)}
							{range.map((v, i) => (
								<input
									key={i ? "end" : "start"}
									aria-label={i ? "حتى" : "من"}
									type="date"
									value={v}
									onChange={(e) =>
										setRange(
											range.map((x, j) => (j === i ? e.target.value : x)),
										)
									}
								/>
							))}
						</header>
					)}
					{k === "home" ? (
						<Dashboard {...{ m, cfg, today, open }} />
					) : k === "new" ? (
						<Editor {...editor} kind="sale" close={() => nav("/sale")} />
					) : k === "settings" ? (
						<>
							<header>
								<button type="button" onClick={() => nav("/password")}>
									تغيير كلمة المرور
								</button>
								<button type="button" onClick={() => form("close")}>
									إقفال الفترة
								</button>
								<span>النسخ والاستعادة موضّحان في docs/deploy.md</span>
							</header>
							<Editor
								{...editor}
								source={cfg}
								kind="settings"
								close={() => nav("/")}
							/>
						</>
					) : labels ? (
						<section className="card">
							<Print />
							{d.product.map(label)}
						</section>
					) : (
						<section className="card">
							{k === "report" && (
								<select value={report} onChange={(e) => choose(e.target.value)}>
									{Object.keys(m.reports).map((s) => (
										<option key={s}>{s}</option>
									))}
								</select>
							)}
							{k === "report" && report === "ملخص السيولة والمخزون" && (
								<p className="my-4">
									الكاش والبنك والكمية وقيمة المخزون بالتكلفة حتى نهاية التاريخ
									المختار. المبيعات والأرباح والمصاريف تخصّ الفترة المحددة.
								</p>
							)}
							{k === "stock" && (
								<Metrics
									values={{
										الكمية: String(sum(d.stock, "stock")),
										المباع: String(sum(d.stock, "sold")),
										المشتريات: String(sum(d.stock, "purchased")),
										المرتجع: String(sum(d.stock, "returned")),
										التكلفة: sum(d.stock, "value"),
										البيع: sum(d.stock, "saleValue"),
										"الربح المتوقع":
											sum(d.stock, "saleValue") - sum(d.stock, "value"),
									}}
								/>
							)}
							{k === "account" && (
								<Metrics
									values={{
										الداخل: sum(
											d.journal.filter((l: Row) => m.cash.includes(l.account)),
											"debit",
										),
										الخارج: sum(
											d.journal.filter((l: Row) => m.cash.includes(l.account)),
											"credit",
										),
										الصافي: m.flow,
									}}
								/>
							)}
							{managed &&
								(!["product", "stock"].includes(k) ||
									d[k].some(hidden) ||
									history) && (
									<header className="historySwitch">
										<button
											type="button"
											aria-pressed={!history}
											onClick={() => showHistory(false)}
										>
											النشطة
										</button>
										<button
											type="button"
											aria-pressed={history}
											onClick={() => showHistory(true)}
										>
											{vouchers
												? "السندات الملغاة"
												: invoices
													? "الفواتير الملغاة"
													: "الأرشيف"}{" "}
											({d[k].filter(hidden).length})
										</button>
									</header>
								)}
							{current.rows && (
								<Table
									key={k + report + history}
									rowAction={managed ? rowAction : undefined}
									{...current}
									open={k === "report" ? undefined : open}
									title={k === "report" ? report : names[k]}
								/>
							)}
						</section>
					)}
				</div>
			</main>
			{detail && (
				<div className="overlay">
					<section className="card document">
						<header>
							{brand}
							<Print />
							<button type="button" onClick={() => view(null)}>
								<X />
							</button>
						</header>
						<p>
							{cfg.address} {cfg.phone} {cfg.taxNo}
						</p>
						<h2>
							{actions[r.k]} · {r.id}
						</h2>
						<header>
							{(party ||
								prod ||
								bill ||
								["receipt", "voucher"].includes(r.k)) &&
								rowAction(r)}
							{(party || prod) && !r.archived && (
								<button type="button" onClick={() => form(r.k, r)}>
									تعديل
								</button>
							)}
							{prod && (
								<button type="button" onClick={() => form("adjust", r)}>
									تسوية المخزون
								</button>
							)}
							{(bill || party) && !hidden(r) && (
								<button
									type="button"
									onClick={() =>
										form(
											["customer", "sale"].includes(r.k)
												? "receipt"
												: "voucher",
											r,
										)
									}
								>
									دفعة جديدة
								</button>
							)}
							{bill && (
								<button
									type="button"
									onClick={() => {
										view(null);
										if (r.k === "sale") nav("/new");
										else form("purchase");
									}}
								>
									فاتورة أخرى
								</button>
							)}
							{bill && !r.cancelled && (
								<>
									<button type="button" onClick={() => form("return", r)}>
										إرجاع
									</button>

									{r.schedule?.length > 0 && (
										<button type="button" onClick={() => form("reschedule", r)}>
											إعادة الجدولة
										</button>
									)}
								</>
							)}
							{r.party && (
								<button
									type="button"
									onClick={() => open(m.byId.get(r.party)!)}
								>
									حساب الطرف
								</button>
							)}
							{r.k === "cheque" && ["معلق", "مودع"].includes(r.status) && (
								<button type="button" onClick={() => form("check", r)}>
									تحديث الحالة
								</button>
							)}
						</header>
						<div className="facts">
							{Object.keys(titles)
								.filter(
									(key) =>
										r[key] != null &&
										r[key] !== "" &&
										!(bill && ["cost", "profit", "gross"].includes(key)),
								)
								.map((key) => (
									<div key={key}>
										<small>{titles[key]}</small> {show(key, r[key])}
									</div>
								))}
						</div>
						{r.items && (
							<Table
								tools={false}
								rows={r.items}
								cols="name qty price discount tax value"
							/>
						)}
						{!!r.schedule?.length && (
							<Table tools={false} rows={r.schedule} cols="due amount paid" />
						)}
						{!!r.allocations?.length && (
							<Table tools={false} rows={r.allocations} cols="id amount" />
						)}
						{r.k === "audit" && (
							<pre dir="ltr">
								{JSON.stringify([r.input, r.changes], null, 2)}
							</pre>
						)}
						{party && (
							<>
								<h3>كشف الحساب</h3>
								<header className="controls">
									<input
										type="date"
										value={start}
										onChange={(e) => from(e.target.value)}
									/>
									<input
										type="date"
										value={end}
										onChange={(e) => to(e.target.value)}
									/>
								</header>
								<Table
									rows={statement}
									cols="date ref kind debit credit balance"
									title={"كشف حساب " + r.name}
								/>
								<h3>المستندات</h3>
								<Table
									rows={related}
									open={open}
									cols="date id total paid remaining amount status"
								/>
								{r.k === "supplier" ? (
									<Table
										rows={d.product.filter((a: Row) => a.supplier === r.id)}
										cols="name stock price"
										open={open}
									/>
								) : (
									<>
										<h3>الأقساط</h3>
										<Table
											rows={m.plans.filter(
												(a) => a.party === r.id && within(a),
											)}
											cols={cols.installment}
											open={open}
										/>
									</>
								)}
							</>
						)}
						{r.k === "account" && (
							<Table
								rows={d.journal.filter((a: Row) => a.account === r.id)}
								cols={cols.journal}
							/>
						)}
						{prod && (
							<>
								<Metrics
									values={{
										"إيراد المبيعات": sum(activity, "revenue"),
										"الربح المحقق": sum(activity, "profit"),
									}}
								/>
								{label(r)}
								<h3>الحركات</h3>
								<Table
									rows={d.movement.filter((a: Row) => a.ref === r.id)}
									cols={cols.movement}
								/>
								<h3>سجل الفواتير</h3>
								<Table
									rows={m.details.filter((a) => a.id === r.id)}
									cols="invoice date customer phone qty price value discount total paid remaining status method profit"
									open={(a: Row) => open(m.byId.get(a.invoice)!)}
								/>
							</>
						)}
						<p>
							{cfg.footer} · {cfg.currency}
						</p>
					</section>
				</div>
			)}
			{modal && (
				<div className="overlay">
					<Editor {...editor} kind={modal.kind} source={modal.source} />
				</div>
			)}
			{toast && <div className="toast">{toast}</div>}
			<style>{`@media print{@page{size:${cfg.paper === "80mm" ? "80mm 297mm" : "A4"};margin:5mm}}`}</style>
		</div>
	);
}
