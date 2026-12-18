// Records the three Vecto marketing clips as raw WebM. Point it at a THROWAWAY copy of the site: it creates a load,
// tenders one and makes invoices.
//   BASE_URL=http://demo.localhost:8020 VECTO_USER=... VECTO_PASSWORD_FILE=... node record.mjs [clip ...]
// DRY=1 takes a screenshot at each step (./steps) instead of recording.
import { chromium } from "playwright"
import { readFileSync, mkdirSync } from "node:fs"

const BASE = process.env.BASE_URL, USER = process.env.VECTO_USER
const PASSWORD = readFileSync(process.env.VECTO_PASSWORD_FILE, "utf8").trim()
const TENDER_LOAD = process.env.TENDER_LOAD || "L-13728", BILLING_LOAD = process.env.BILLING_LOAD || "L-13715"
const PICKUP = process.env.PICKUP_DATE || "2026-12-21"
const DRY = !!process.env.DRY
const size = { width: 1440, height: 900 }
if (!BASE || /:8005\b/.test(BASE)) throw new Error("Set BASE_URL to a throwaway copy, not the dev site.")

const browser = await chromium.launch({ channel: "chrome" }) // headless: no cursor, no devtools
const ctx = await browser.newContext({ viewport: size, colorScheme: "light", locale: "en-US", timezoneId: "America/Chicago" })
await ctx.addInitScript(() => {
	localStorage.setItem("vecto.theme", "light")
	// No toasts or tooltips in the picture; the status and rows on screen show the result instead.
	const css = document.createElement("style")
	css.textContent = "[data-sonner-toaster],[role=region][aria-label*=otification],[data-slot=content]:has([data-slot=bubble]){display:none!important}"
	document.addEventListener("DOMContentLoaded", () => document.head.append(css))
})
const page = await ctx.newPage()
page.on("pageerror", (e) => console.log("PAGE ERROR", e.message))
page.on("response", (r) => r.status() >= 400 && console.log("HTTP", r.status(), r.url().slice(0, 140)))

const pause = (ms) => page.waitForTimeout(ms)
let clip = "", n = 0, t0 = 0
async function step(name, ms) {
	if (DRY) await page.screenshot({ path: `steps/${clip}-${String(++n).padStart(2, "0")}-${name}.png` })
	console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)}s ${name}`)
	await pause(ms)
}
const button = (name, scope = page) => scope.getByRole("button", { name, exact: true })
const dialog = () => page.getByRole("dialog").last()
async function pick(label, text) {
	const box = dialog().getByRole("combobox", { name: `${label} value` })
	await box.click()
	await box.pressSequentially(text, { delay: 60 })
	await page.getByRole("option", { name: new RegExp(text, "i") }).first().click()
}
async function confirmWith(label) {
	await button(label, dialog()).click()
	await page.mouse.move(700, 22) // off the rows, so none stays highlighted
	await page.getByRole("dialog").waitFor({ state: "hidden" })
}
const badge = (status) => page.locator("header").getByText(status, { exact: true }).first().waitFor()

const clips = {
	"load-management": {
		async before() {
			await page.goto(`${BASE}/vecto/loads`, { waitUntil: "networkidle" })
		},
		async run() {
			await step("list", 900)
			await button("New Load").click()
			await step("dialog", 700)
			await pick("Customer", "Bluewater")
			await pick("Origin", "Atlanta")
			await pick("Destination", "Dallas")
			await dialog().getByPlaceholder("Choose a date").first().click()
			await step("calendar", 600)
			await page.locator(`[data-value='${PICKUP}']:not([data-outside-view])`).click()
			await step("filled", 1300)
			await confirmWith("Create Load")
			await page.getByRole("row").nth(1).getByText("Bluewater").waitFor()
			await step("list-with-new-load", 2600)
		},
	},
	"tendering-dispatch": {
		async before() {
			await page.goto(`${BASE}/vecto/loads/${TENDER_LOAD}`, { waitUntil: "networkidle" })
		},
		async run() {
			await step("load", 700)
			await button("Assign Carrier").click()
			await page.getByText("Great Plains Trucking").first().waitFor()
			await step("compare", 1300)
			await page.getByRole("row", { name: /Great Plains/ }).getByRole("button", { name: "Tender" }).click()
			await step("offer", 600)
			await button("Preview", dialog()).click()
			await button("Confirm Tender", dialog()).waitFor()
			await step("offer-preview", 800)
			await confirmWith("Confirm Tender")
			await badge("Tendered")
			await step("tendered", 1200)
			await page.getByRole("button", { name: /^Actions for/ }).click()
			await page.getByRole("menuitem", { name: "Record Accept" }).click()
			await button("Record Accept", dialog()).waitFor()
			await step("accept", 600)
			await confirmWith("Record Accept")
			await badge("Confirmed")
			await step("confirmed", 600)
			await button("Change Status").click()
			await page.getByRole("option", { name: "Dispatched" }).click()
			await step("status", 500)
			await button(/Preview/, dialog()).click()
			await button(/^Confirm|Change Status/, dialog()).waitFor()
			await step("status-preview", 500)
			await button(/^Confirm|Change Status/, dialog()).click()
			await badge("Dispatched")
			await step("dispatched", 1300)
		},
	},
	billing: {
		async before() {
			await page.goto(`${BASE}/vecto/loads/${BILLING_LOAD}`, { waitUntil: "networkidle" })
		},
		async run() {
			await step("load", 900)
			await page.getByRole("tab", { name: "Billing" }).click()
			await step("billing", 700)
			for (const [side, shown] of [["customer invoice", "sales"], ["carrier bill", "purchase"]]) {
				await button(`Create ${side}`).click()
				await step(`${shown}-dialog`, 350)
				await button("Preview", dialog()).click()
				await button("Save Draft", dialog()).waitFor()
				await step(`${shown}-preview`, 1000)
				await confirmWith("Save Draft")
				await button(`Create ${side}`).waitFor({ state: "hidden" })
				await step(`${shown}-created`, 500)
			}
			await badge("Invoiced")
			await step("both", 2400)
		},
	},
}

mkdirSync("steps", { recursive: true })
await page.goto(`${BASE}/login`)
await page.fill("#login_email", USER)
await page.fill("#login_password", PASSWORD)
await page.keyboard.press("Enter")
await page.waitForURL((u) => !u.pathname.startsWith("/login"))
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(clips)) {
	clip = name
	n = 0
	console.log(name)
	await clips[name].before()
	await page.evaluate(() => document.fonts.ready)
	await pause(800)
	if (!DRY) await page.screencast.start({ path: `${name}.webm`, size, quality: 100 })
	t0 = Date.now()
	try {
		await clips[name].run()
	} catch (e) {
		console.log("FAILED", e.message.slice(0, 900))
		await page.screenshot({ path: `steps/${name}-FAILED.png` })
		process.exitCode = 1
	}
	if (!DRY) await page.screencast.stop()
}
await browser.close()
