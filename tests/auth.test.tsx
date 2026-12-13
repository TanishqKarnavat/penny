// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Login, PasswordSettings } from "../src/auth";

const auth = vi.hoisted(() => ({
  updateUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOtp: vi.fn(),
}));
vi.mock("../src/data", () => ({ db: { auth } }));
vi.mock("../src/theme", () => ({ ThemeToggle: () => null }));
const address = "tester@example.com";
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

test("an existing user chooses a simple password without a new account or email", async () => {
  auth.updateUser.mockResolvedValue({ error: null });
  render(<PasswordSettings email={address} />);
  press("Set or change password");
  fill("New password", "orange meadow");
  fill("Confirm password", "another");
  press("Save password");
  expect(screen.getByRole("alert").textContent).toContain("don’t match");
  expect(auth.updateUser).not.toHaveBeenCalled();
  fill("Confirm password", "orange meadow");
  press("Save password");
  expect((await screen.findByRole("status")).textContent).toContain(
    "Password saved",
  );
  expect(auth.updateUser).toHaveBeenCalledWith({ password: "orange meadow" });
  expect(auth.signInWithOtp).not.toHaveBeenCalled();
  expect(screen.queryByLabelText("New password")).toBeNull();
});
test("password sign-in preserves spaces and never sends a link on failure", async () => {
  auth.signInWithPassword.mockResolvedValue({
    error: { code: "invalid_credentials" },
  });
  render(<Login onDemo={() => {}} />);
  fill("Email address", address);
  fill("Password", " lemon tea ");
  press("Sign in");
  await screen.findByRole("alert");
  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: address,
    password: " lemon tea ",
  });
  expect(auth.signInWithOtp).not.toHaveBeenCalled();
  press("Forgot your password? Use an email link");
  expect(screen.queryByLabelText("Password")).toBeNull();
  auth.signInWithOtp.mockResolvedValue({
    error: { code: "over_email_send_rate_limit" },
  });
  press("Email me a sign-in link");
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("email limit"),
  );
  expect(auth.signInWithOtp).toHaveBeenCalledTimes(1);
  expect(auth.signInWithOtp).toHaveBeenCalledWith({
    email: address,
    options: { emailRedirectTo: window.location.origin, shouldCreateUser: false },
  });
});
test("rejected password update never reports success", async () => {
  auth.updateUser.mockResolvedValue({
    error: { message: "Choose a longer password" },
  });
  render(<PasswordSettings email={address} />);
  press("Set or change password");
  fill("New password", "orange");
  fill("Confirm password", "orange");
  press("Save password");
  expect((await screen.findByRole("alert")).textContent).toContain("longer");
  expect(screen.queryByRole("status")).toBeNull();
});
