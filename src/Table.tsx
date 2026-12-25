import { flushSync } from "react-dom";
import { useState, useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { Printer, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { amount, actions, type Row } from "./shared";
export const titles: Row = {
	initialCash: "رأس المال النقدي الافتتاحي",
	cashNow: "الكاش المتاح",
	bankNow: "رصيد البنوك",
	customer: "الزبون",
	id: "الرقم",
	name: "الاسم",
	date: "التاريخ",
	phone: "الهاتف",
	company: "الشركة",
	email: "البريد",
	address: "العنوان",
	whatsapp: "واتساب",
	category: "التصنيف",
	sku: "SKU",
	barcode: "باركود",
	price: "السعر",
	cost: "التكلفة",
	qty: "الكمية",
	stock: "الرصيد الكمي",
	sold: "المباع",
	value: "القيمة",
	min: "الحد",
	unit: "الوحدة",
	supplier: "المورد",
	margin: "الهامش",
	profit: "الربح",
	balance: "الرصيد",
	payable: "عليك للمورد",
	supplierCredit: "لك عند المورد",
	initial: "الافتتاحي الأصلي",
	disbursed: "المدفوع فعليًا",
	creditUsed: "المستخدم من رصيدك",
	advance: "دفعة مقدمة",
	openingApplied: "مسدد من الافتتاحي",
	opening: "الافتتاحي",
	limit: "حد الائتمان",
	available: "المتاح",
	count: "الفواتير",
	last: "آخر شراء",
	total: "الإجمالي",
	paid: "المدفوع",
	down: "الدفعة الأولى",
	pending: "معلق",
	remaining: "المتبقي",
	method: "طريقة الدفع",
	status: "الحالة",
	cancelledOn: "تاريخ الإلغاء",
	reversal: "مرجع الإلغاء",
	alreadyReturned: "مردود سابقًا",
	reversedAmount: "المعكوس عند الإلغاء",
	discount: "الخصم",
	tax: "الضريبة",
	extra: "إضافي",
	notes: "ملاحظات",
	ref: "المرجع",
	invoice: "الفاتورة",
	reference: "مرجع خارجي",
	party: "الطرف",
	due: "الاستحقاق",
	amount: "المبلغ",
	account: "الحساب",
	to: "إلى",
	before: "قبل",
	reason: "السبب",
	document: "المستند",
	user: "المستخدم",
	number: "رقم الشيك",
	owner: "المالك",
	bank: "البنك",
	issue: "الإصدار",
	direction: "الاتجاه",
	kind: "العملية",
	key: "السجل",
	time: "الوقت",
	debit: "مدين",
	credit: "دائن",
	revenue: "الإيراد",
	expenses: "المصاريف",
	net: "الصافي",
	flow: "التدفق",
	returned: "المرتجع",
	refund: "المردود",
	purchased: "المشتريات",
	overdue: "المتأخر",
	days: "عمر الدين",
	saleValue: "قيمة البيع",
	products: "الأصناف",
	scheduled: "أقساط متبقية",
	gross: "مجمل الربح",
};
const monetary =
	"initialCash cashNow bankNow alreadyReturned reversedAmount initial payable supplierCredit disbursed creditUsed advance openingApplied price cost value profit balance opening limit available total paid down pending remaining discount tax extra amount debit credit revenue expenses net flow refund overdue saleValue scheduled gross".split(
		" ",
	);
export function show(k: string, v: any) {
	if (v == null) return "";
	if (monetary.includes(k)) return amount(v);
	if (k === "kind" || k === "reason") return actions[v] || v;
	if (k === "time") return new Date(v).toLocaleString("ar");
	return String(v);
}
export function Barcode({ code }: { code: string }) {
	const svg = useRef(null);
	useEffect(() => {
		if (/^[ -~]+$/.test(code))
			JsBarcode(svg.current, code, { format: "CODE128", height: 54 });
	}, [code]);
	return <svg className="max-w-full" ref={svg} />;
}
export function Print() {
	return (
		<button type="button" onClick={() => window.print()}>
			<Printer />
			طباعة / PDF
		</button>
	);
}
export default function Table({
	rows,
	cols,
	open,
	title = "السيف",
	tools = true,
	rowAction,
}: any) {
	const [q, search] = useState(""),
		[term, set] = useState(""),
		[page, go] = useState(0),
		[sort, order] = useState(""),
		[dir, toggle] = useState(1);
	useEffect(() => {
		const timer = setTimeout(() => {
			set(q);
			go(0);
		}, 200);
		return () => clearTimeout(timer);
	}, [q]);
	const keys: string[] = cols.split(" ").filter(Boolean);
	const [filters, filter] = useState<Row>({});
	const selectors = [
		"status",
		"category",
		"supplierName",
		"method",
		"account",
		"direction",
		"party",
	].filter(
		(k) =>
			keys.includes(k) || (k === "supplierName" && keys.includes("supplier")),
	);
	const numeric = keys.filter((k) =>
		["price", "sold", "stock", "balance", "remaining", "overdue"].includes(k),
	);
	const [field, select] = useState(""),
		[min, lower] = useState(""),
		[max, upper] = useState("");
	const passes = (r: Row) =>
		Object.entries(filters).every(([k, v]) => !v || r[k] === v) &&
		(!field ||
			((!min || r[field] >= +min * (monetary.includes(field) ? 100 : 1)) &&
				(!max || r[field] <= +max * (monetary.includes(field) ? 100 : 1))));
	const [printing, printAll] = useState(false);
	useEffect(() => {
		const before = () => flushSync(() => printAll(true)),
			after = () => printAll(false);
		window.addEventListener("beforeprint", before);
		window.addEventListener("afterprint", after);
		return () => {
			window.removeEventListener("beforeprint", before);
			window.removeEventListener("afterprint", after);
		};
	}, []);
	const data: Row[] = rows
		.filter(passes)
		.filter(
			(r: Row) =>
				!term ||
				[
					...keys.map((k) =>
						show(k, k === "supplier" ? r.supplierName || r[k] : r[k]),
					),
					r.sku,
					r.phone,
					r.barcode,
					r.items?.map((i: Row) => i.name),
				]
					.join(" ")
					.toLowerCase()
					.includes(term.toLowerCase()),
		);
	if (sort)
		data.sort(
			(a, b) =>
				dir *
				(typeof a[sort] === "number"
					? a[sort] - b[sort]
					: String(a[sort]).localeCompare(String(b[sort]))),
		);
	const last = Math.max(0, Math.ceil(data.length / 15) - 1),
		p = Math.min(last, page);
	async function excel() {
		const { Workbook } = await import("exceljs");
		const wb = new Workbook(),
			ws = wb.addWorksheet("السيف", { views: [{ rightToLeft: true }] });
		ws.addRow(keys.map((k) => titles[k]));
		for (const r of data)
			ws.addRow(
				keys.map((k) =>
					monetary.includes(k)
						? (r[k] ?? 0) / 100
						: show(k, k === "supplier" ? r.supplierName || r[k] : r[k]),
				),
			);
		ws.columns.forEach((c) => {
			c.width = 23;
		});
		ws.getRow(1).font = { bold: true };
		const a = document.createElement("a");
		a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]));
		a.download = `${title}.xlsx`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 5000);
	}
	return (
		<div className="tableBox">
			{tools && (
				<header className="controls">
					<input
						id="search"
						placeholder="بحث في السجلات…"
						value={q}
						onChange={(e) => search(e.target.value)}
					/>
					{selectors.map((k) => (
						<select
							key={k}
							value={filters[k] || ""}
							onChange={(e) => {
								filter({ ...filters, [k]: e.target.value });
								go(0);
							}}
						>
							<option value="">{titles[k] || "المورد"} · الكل</option>
							{Array.from(
								new Set<string>(rows.map((r: Row) => r[k]).filter(Boolean)),
							).map((v) => (
								<option key={v}>{v}</option>
							))}
						</select>
					))}
					{numeric.length > 0 && (
						<select
							value={field}
							onChange={(e) => {
								select(e.target.value);
								go(0);
							}}
						>
							<option value="">نطاق القيم</option>
							{numeric.map((k) => (
								<option key={k} value={k}>
									{titles[k]}
								</option>
							))}
						</select>
					)}
					{field && (
						<>
							<input
								type="number"
								placeholder="من"
								value={min}
								onChange={(e) => lower(e.target.value)}
							/>
							<input
								type="number"
								placeholder="إلى"
								value={max}
								onChange={(e) => upper(e.target.value)}
							/>
						</>
					)}
					<button type="button" onClick={excel}>
						<Download />
						Excel
					</button>
					<Print />
				</header>
			)}
			<div className="scroll">
				<table>
					<thead>
						<tr>
							{rowAction && <th className="rowAction">إجراء</th>}
							{keys.map((k) => (
								<th
									key={k}
									onClick={() => {
										order(k);
										toggle(k === sort ? -dir : 1);
									}}
								>
									{titles[k]} {sort === k ? (dir === 1 ? "↑" : "↓") : ""}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{(tools && !printing ? data.slice(p * 15, p * 15 + 15) : data).map(
							(r) => (
								<tr
									key={
										JSON.stringify(keys.map((k) => r[k])) +
										String(r.time || r.id || "")
									}
									onClick={() => open?.(r)}
									className={open ? "click " : ""}
								>
									{rowAction && <td className="rowAction">{rowAction(r)}</td>}
									{keys.map((k) => (
										<td key={k}>
											{k === "name" && r.image && (
												<img src={r.image} width="34" alt="" />
											)}
											<span className={k === "status" ? "pill" : ""}>
												{show(
													k,
													k === "supplier" ? r.supplierName || r[k] : r[k],
												)}
											</span>
										</td>
									))}
								</tr>
							),
						)}
					</tbody>
				</table>
			</div>
			{!data.length && <p className="p-8 text-center">لا توجد سجلات مطابقة</p>}
			{tools && (
				<footer>
					<small>{data.length} سجل</small>
					<button type="button" disabled={!p} onClick={() => go(p - 1)}>
						<ChevronRight />
					</button>
					{p + 1} / {last + 1}
					<button type="button" disabled={p === last} onClick={() => go(p + 1)}>
						<ChevronLeft />
					</button>
				</footer>
			)}
		</div>
	);
}
