import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertTriangle, Loader2, CheckCircle, Clock } from "lucide-react";
import { toast } from "sonner";

/**
 * Non-dismissible compliance modal.
 * Cannot be closed with Esc, outside click, or close button.
 * Users must submit a valid transaction hash to proceed.
 */
export default function ComplianceModal() {
  const [hash, setHash] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const complianceQuery = trpc.compliance.getStatus.useQuery();
  const submitMutation = trpc.compliance.submitHash.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      toast.success("Transaction hash submitted for review");
    },
    onError: (err) => {
      if (err.message.includes("409") || err.message.includes("resubmit") || err.message.includes("already submitted")) {
        setError("Hash already submitted. Cannot resubmit.");
        setSubmitted(true);
      } else {
        setError(err.message);
      }
    },
  });

  const hashRegex = /^0x[a-fA-F0-9]{64}$/;

  function handleSubmit() {
    setError("");
    if (!hashRegex.test(hash)) {
      setError("Invalid format. Must be 0x followed by 64 hex characters.");
      return;
    }
    submitMutation.mutate({ hash });
  }

  const isAlreadySubmitted = complianceQuery.data?.taxStatus === "submitted";

  // Prevent any dismissal - this is a fixed overlay
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-sm"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <div
        className="w-full max-w-md mx-4 bg-card border border-border/50 rounded-2xl p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {submitted || isAlreadySubmitted ? (
          // Under Review state
          <div className="text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-neon-cyan/10 border border-neon-cyan/30 flex items-center justify-center mx-auto">
              <Clock className="w-8 h-8 text-neon-cyan" />
            </div>
            <h2 className="text-xl font-bold text-foreground">Under Review</h2>
            <p className="text-muted-foreground text-sm">
              Your transaction hash has been submitted and is currently under review.
              You will be notified once compliance verification is complete.
            </p>
            <div className="bg-secondary/30 rounded-lg p-3">
              <p className="text-xs font-mono text-muted-foreground break-all">
                {hash || complianceQuery.data?.taxHash || "Submitted"}
              </p>
            </div>
          </div>
        ) : (
          // Submit hash state
          <div className="space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-destructive/10 border border-destructive/30 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-8 h-8 text-destructive" />
              </div>
              <h2 className="text-xl font-bold text-foreground mb-2">Compliance Required</h2>
              <p className="text-muted-foreground text-sm">
                Your account has been flagged for compliance review. Please submit the
                transaction hash for your tax settlement payment to proceed.
              </p>
            </div>

            {complianceQuery.data?.taxAmount && (
              <div className="bg-secondary/30 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Amount Due:</span>
                  <span className="text-foreground font-semibold">{complianceQuery.data.taxAmount}</span>
                </div>
                {complianceQuery.data.taxCustodialAddress && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Send To:</span>
                    <span className="text-foreground font-mono text-xs break-all">
                      {complianceQuery.data.taxCustodialAddress}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Input
                placeholder="0x... (transaction hash)"
                value={hash}
                onChange={(e) => { setHash(e.target.value); setError(""); }}
                className="bg-input/50 border-border/50 font-mono text-sm"
              />
              {error && (
                <p className="text-destructive text-xs">{error}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Format: 0x followed by 64 hexadecimal characters
              </p>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={submitMutation.isPending || !hash}
              className="w-full bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-semibold"
            >
              {submitMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Submit Transaction Hash"
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
