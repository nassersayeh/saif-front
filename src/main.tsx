import { Button } from "./button";
import { useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation, useNavigate } from "react-router-dom";
import {
	QueryClient,
	QueryClientProvider,
	useQuery,
} from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import {
	ShieldCheck,
	ArrowLeft,
	Eye,
	EyeOff,
	LockKeyhole,
	UserRound,
} from "lucide-react";
import "@fontsource/cairo/arabic-400.css";
import "@fontsource/cairo/arabic-700.css";
import "./style.css";
import { api } from "./shared";
const Books = lazy(() => import("./Books"));
const client = new QueryClient({
	defaultOptions: { queries: { retry: false } },
});
function Login({ change = false, requiredChange = false }) {
	const navigate = useNavigate();
	const route = useLocation();
	const {
		register,
		handleSubmit,
		formState: { isSubmitting },
	} = useForm();
	const [error, set] = useState(""),
		[show, toggle] = useState(false);
	return (
		<main className="login">
			<section className="pitch">
				<div className="brand">
					<ShieldCheck size={40} /> السيف للمحاسبة
				</div>
				<div>
					<small>AL SAIF • ACCOUNTING</small>
					<h1>
						أعمالك اليومية،
						<br />
						<span>في ميزان واحد.</span>
					</h1>
					<p>تابع مبيعاتك ومخزونك وتدفّق أموالك من مكان واحد.</p>
				</div>
				<div className="chartArt">
					{[29, 40, 34, 58, 45, 66, 56, 72, 87, 76, 99].map((h, i) => (
						<i key={h} style={{ height: `${h}%` }} />
					))}
				</div>
			</section>
			<section className="loginForm">
				<form
					onSubmit={handleSubmit(async (data) => {
						try {
							await api(change ? "password" : "login", data);
							location.replace(change ? "/?changed=1" : "/");
						} catch (err) {
							set(
								change
									? err instanceof Error
										? err.message
										: "تعذر حفظ كلمة المرور"
									: "تعذّر الدخول. تحقق من بياناتك واتصالك بالخادم",
							);
						}
					})}
				>
					<div className="mark">
						<ShieldCheck size={34} />
					</div>
					<h2>{change ? "تغيير كلمة المرور" : "مرحبًا بعودتك"}</h2>
					<p>
						{change
							? "اختر كلمة جديدة من 12 محرفًا على الأقل، ثم سجّل الدخول مجددًا."
							: route.search === "?changed=1"
								? "تم تغيير كلمة المرور. سجّل الدخول بالكلمة الجديدة."
								: "سجّل الدخول إلى حسابك في السيف للمحاسبة"}
					</p>
					{!change && (
						<label>
							اسم المستخدم
							<div className="input">
								<UserRound />
								<input
									required
									autoComplete="username"
									type="text"
									{...register("name")}
								/>
							</div>
						</label>
					)}
					<label>
						{change ? "كلمة المرور الجديدة" : "كلمة المرور"}
						<div className="input">
							<LockKeyhole />
							<input
								required
								minLength={change ? 12 : 1}
								autoComplete={change ? "new-password" : "current-password"}
								type={show ? "text" : "password"}
								{...register("password")}
							/>
							<button
								type="button"
								aria-label="إظهار كلمة المرور"
								onClick={() => toggle(!show)}
							>
								{show ? <EyeOff /> : <Eye />}
							</button>
						</div>
					</label>
					{!change && (
						<label className="flex gap-2">
							<input type="checkbox" {...register("remember")} /> تذكّرني على هذا
							الجهاز
						</label>
					)}
					<strong role="alert">{error}</strong>
					<Button disabled={isSubmitting} type="submit" className="w-full">
						{change ? "حفظ كلمة المرور" : "تسجيل الدخول"}
						<ArrowLeft />
					</Button>
					{change && !requiredChange && (
						<button
							type="button"
							className="mt-3 w-full"
							onClick={() => navigate("/settings", { replace: true })}
						>
							إلغاء
						</button>
					)}
				</form>
			</section>
		</main>
	);
}
function Root() {
	const route = useLocation();
	const me = useQuery({ queryKey: ["me"], queryFn: () => api("me") });
	const wait = (
		<div className="animate-pulse m-10 h-32 bg-slate-200 rounded-xl" />
	);
	if (me.isPending) return wait;
	if (!me.data || me.data.reset || route.pathname === "/password")
		return (
			<Login
				key={me.data ? "change" : "login"}
				requiredChange={!!me.data?.reset}
				change={!!me.data}
			/>
		);
	return (
		<Suspense fallback={wait}>
			<Books user={me.data.name} />
		</Suspense>
	);
}
createRoot(document.getElementById("root")!).render(
	<QueryClientProvider client={client}>
		<BrowserRouter>
			<Root />
		</BrowserRouter>
	</QueryClientProvider>,
);
