import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ArrowLeft, Bell, Send, Users, User, Shield } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import AdminNav from "@/components/AdminNav";

const NOTIFICATION_TYPES = [
  { value: "info", label: "Info", color: "text-blue-400" },
  { value: "success", label: "Success", color: "text-green-400" },
  { value: "warning", label: "Warning", color: "text-yellow-400" },
  { value: "error", label: "Error", color: "text-red-400" },
  { value: "trade", label: "Trade", color: "text-cyan-400" },
  { value: "kyc", label: "KYC", color: "text-purple-400" },
  { value: "system", label: "System", color: "text-emerald-400" },
];

export default function AdminNotifications() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<string>("info");
  const [targetUserId, setTargetUserId] = useState<string>("0");
  const [link, setLink] = useState("");

  const usersQuery = trpc.admin.listUsers.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });
  const notificationsQuery = trpc.admin.listNotifications.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });

  const sendMutation = trpc.admin.sendNotification.useMutation({
    onSuccess: () => {
      toast.success("Notification sent successfully!");
      setTitle("");
      setMessage("");
      setType("info");
      setLink("");
      notificationsQuery.refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4">
        <Card className="w-full max-w-md bg-card/80 backdrop-blur-xl border-border/50">
          <CardContent className="pt-6 text-center">
            <Shield className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">Access Denied</h2>
            <p className="text-muted-foreground mb-4">Admin privileges required.</p>
            <Button onClick={() => navigate("/")} variant="outline">
              Go Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleSend = () => {
    if (!title.trim() || !message.trim()) {
      toast.error("Title and message are required");
      return;
    }
    sendMutation.mutate({
      userId: parseInt(targetUserId),
      title: title.trim(),
      message: message.trim(),
      type: type as any,
      link: link.trim() || undefined,
    });
  };

  const allNotifications = notificationsQuery.data || [];
  const users = usersQuery.data || [];

  return (
    <div className="min-h-screen bg-[#0a0a0f] p-6">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-neon-cyan/3 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-neon-purple/3 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to App
            </Button>
            <h1 className="text-2xl font-bold gradient-text">Notifications Manager</h1>
          </div>
          <Badge variant="secondary">
            {allNotifications.length} Total Sent
          </Badge>
        </div>

        <AdminNav />

        <Tabs defaultValue="send" className="space-y-6">
          <TabsList className="bg-secondary/30 border border-border/30">
            <TabsTrigger value="send" className="data-[state=active]:bg-neon-cyan/20 data-[state=active]:text-neon-cyan">Send Notification</TabsTrigger>
            <TabsTrigger value="history" className="data-[state=active]:bg-neon-cyan/20 data-[state=active]:text-neon-cyan">History</TabsTrigger>
          </TabsList>

          <TabsContent value="send">
            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader>
                <CardTitle className="text-foreground text-sm flex items-center gap-2">
                  <Send className="w-4 h-4 text-neon-cyan" />
                  Compose Notification
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Target */}
                <div className="space-y-2">
                  <Label className="text-foreground text-xs">Recipient</Label>
                  <Select value={targetUserId} onValueChange={setTargetUserId}>
                    <SelectTrigger className="bg-input/50 border-border/50 text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">
                        <div className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-neon-green" />
                          <span>All Users (Broadcast)</span>
                        </div>
                      </SelectItem>
                      {users.map((u: any) => (
                        <SelectItem key={u.id} value={u.id.toString()}>
                          <div className="flex items-center gap-2">
                            <User className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>{u.name || u.email || `User #${u.id}`}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Type */}
                <div className="space-y-2">
                  <Label className="text-foreground text-xs">Type</Label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger className="bg-input/50 border-border/50 text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NOTIFICATION_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          <span className={t.color}>{t.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Title */}
                <div className="space-y-2">
                  <Label className="text-foreground text-xs">Title *</Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Notification title..."
                    className="bg-input/50 border-border/50 text-foreground"
                    maxLength={255}
                  />
                </div>

                {/* Message */}
                <div className="space-y-2">
                  <Label className="text-foreground text-xs">Message *</Label>
                  <Textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write your notification message..."
                    className="bg-input/50 border-border/50 text-foreground min-h-[100px]"
                  />
                </div>

                {/* Link (optional) */}
                <div className="space-y-2">
                  <Label className="text-foreground text-xs">Link (optional)</Label>
                  <Input
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="/dashboard or https://..."
                    className="bg-input/50 border-border/50 text-foreground"
                  />
                </div>

                {/* Preview */}
                <div className="bg-secondary/20 rounded-lg p-4 space-y-2">
                  <p className="text-xs text-muted-foreground font-medium">Preview</p>
                  <div className="flex items-start gap-3">
                    <div className={NOTIFICATION_TYPES.find(t => t.value === type)?.color || "text-blue-400"}>
                      <Bell className="w-4 h-4 mt-0.5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{title || "Title..."}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{message || "Message..."}</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-1">
                        To: {targetUserId === "0" ? "All Users" : users.find((u: any) => u.id.toString() === targetUserId)?.name || `User #${targetUserId}`}
                      </p>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={handleSend}
                  disabled={sendMutation.isPending || !title.trim() || !message.trim()}
                  className="w-full bg-neon-cyan/20 hover:bg-neon-cyan/30 text-neon-cyan border border-neon-cyan/30"
                >
                  {sendMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Send Notification
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            <Card className="bg-card/80 backdrop-blur-xl border-border/50">
              <CardHeader>
                <CardTitle className="text-foreground text-sm">Sent Notifications</CardTitle>
              </CardHeader>
              <CardContent>
                {allNotifications.length === 0 ? (
                  <p className="text-center text-muted-foreground text-sm py-8">No notifications sent yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Type</TableHead>
                          <TableHead className="text-xs">Recipient</TableHead>
                          <TableHead className="text-xs">Title</TableHead>
                          <TableHead className="text-xs">Message</TableHead>
                          <TableHead className="text-xs">Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {allNotifications.map((n: any) => (
                          <TableRow key={n.id}>
                            <TableCell>
                              <Badge
                                variant="secondary"
                                className={`text-[10px] ${NOTIFICATION_TYPES.find(t => t.value === n.type)?.color || ""}`}
                              >
                                {n.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-foreground">
                              {n.userId === 0 ? (
                                <span className="flex items-center gap-1">
                                  <Users className="w-3 h-3 text-neon-green" /> All
                                </span>
                              ) : (
                                <span className="flex items-center gap-1">
                                  <User className="w-3 h-3" /> #{n.userId}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-foreground font-medium max-w-[150px] truncate">
                              {n.title}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                              {n.message}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {new Date(n.createdAt).toLocaleDateString()}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
