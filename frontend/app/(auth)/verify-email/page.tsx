import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";

export const metadata = { title: "Email verification" };

export default function Page() {
  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="text-xl">No verification step needed</CardTitle>
        <CardDescription>Email verification is not required for ZeroDay&apos;s LLM Rakshak accounts.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 px-3.5 py-3 text-sm text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>Your account is active as soon as it is created. Sign in with your email and password to get started.</p>
        </div>
        <Button asChild className="w-full">
          <Link href="/login">Continue to sign in</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
