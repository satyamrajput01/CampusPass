import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { submitOutpass } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { CATEGORY_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/student/apply")({
  component: ApplyPage,
});

type Category = "emergency" | "medical" | "personal" | "academic" | "other";

function ApplyPage() {
  const navigate = useNavigate();
  const submitFn = useServerFn(submitOutpass);
  const [reason, setReason] = useState("");
  const [category, setCategory] = useState<Category>("personal");
  const today = new Date().toISOString().slice(0, 10);
  const [exitDate, setExitDate] = useState(today);
  const [exitTime, setExitTime] = useState("");
  const [returnTime, setReturnTime] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      submitFn({
        data: {
          reason: reason.trim(),
          category,
          exit_date: exitDate,
          exit_time: exitTime,
          expected_return: returnTime || null,
        },
      }),
    onSuccess: () => {
      toast.success("Request submitted to mentor");
      navigate({ to: "/student/history" });
    },
    onError: (e: Error) => toast.error(e.message ?? "Failed to submit"),
  });

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Apply for Outpass"
        subtitle="Your mentor and HOD are assigned automatically."
      />
      <Card className="p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {category === "emergency" && (
                <div className="text-xs text-emergency font-medium">
                  ⚠ Emergency requests are prioritised in approval queues.
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Exit Date</Label>
              <Input
                type="date"
                value={exitDate}
                min={today}
                onChange={(e) => setExitDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Exit Time</Label>
              <Input
                type="time"
                value={exitTime}
                onChange={(e) => setExitTime(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Expected Return Time (optional)</Label>
              <Input
                type="time"
                value={returnTime}
                onChange={(e) => setReturnTime(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Reason</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={4}
              required
              placeholder="Briefly describe the reason for your outpass"
            />
            <div className="text-xs text-muted-foreground text-right">{reason.length}/500</div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => navigate({ to: "/student" })}>
              Cancel
            </Button>
            <Button type="submit" disabled={mut.isPending}>
              {mut.isPending ? "Submitting…" : "Submit Request"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
