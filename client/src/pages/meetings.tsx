import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar, Plus, FileText, Clock, MapPin } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import type { Meeting, Case } from "@shared/schema";

export default function MeetingsPage() {
  const { toast } = useToast();
  const [showNewMeeting, setShowNewMeeting] = useState(false);
  const [showMinutesId, setShowMinutesId] = useState<number | null>(null);
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingTime, setMeetingTime] = useState("");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [meetingCaseId, setMeetingCaseId] = useState("");
  const [meetingParticipants, setMeetingParticipants] = useState("");
  const [meetingAgenda, setMeetingAgenda] = useState("");
  const [minutesText, setMinutesText] = useState("");

  const { data: meetings, isLoading } = useQuery<Meeting[]>({
    queryKey: ["/api/meetings"],
  });

  const { data: cases } = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const createMeetingMutation = useMutation({
    mutationFn: async () => {
      const dateTime = new Date(`${meetingDate}T${meetingTime}`);
      await apiRequest("POST", "/api/meetings", {
        caseId: parseInt(meetingCaseId),
        meetingDate: dateTime.toISOString(),
        location: meetingLocation,
        participants: meetingParticipants.split(",").map((p) => p.trim()).filter(Boolean),
        agenda: meetingAgenda,
      });
    },
    onSuccess: () => {
      toast({ title: "Meeting scheduled" });
      setShowNewMeeting(false);
      setMeetingDate("");
      setMeetingTime("");
      setMeetingLocation("");
      setMeetingCaseId("");
      setMeetingParticipants("");
      setMeetingAgenda("");
      queryClient.invalidateQueries({ queryKey: ["/api/meetings"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const submitMinutesMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/meetings/${showMinutesId}/minutes`, {
        minutes: minutesText,
      });
    },
    onSuccess: () => {
      toast({ title: "Minutes submitted" });
      setShowMinutesId(null);
      setMinutesText("");
      queryClient.invalidateQueries({ queryKey: ["/api/meetings"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const openCases = cases?.filter((c) => c.status !== "closed") || [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Meetings</h1>
          <p className="text-sm text-muted-foreground">
            Schedule and manage parent meetings
          </p>
        </div>
        <Dialog open={showNewMeeting} onOpenChange={setShowNewMeeting}>
          <DialogTrigger asChild>
            <Button data-testid="button-schedule-meeting">
              <Plus className="mr-2 h-4 w-4" /> Schedule Meeting
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Schedule Parent Meeting</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <label className="text-sm font-medium text-foreground">Case</label>
                <Select value={meetingCaseId} onValueChange={setMeetingCaseId}>
                  <SelectTrigger className="mt-1" data-testid="select-meeting-case">
                    <SelectValue placeholder="Select a case" />
                  </SelectTrigger>
                  <SelectContent>
                    {openCases.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.ticketId} - {c.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-foreground">Date</label>
                  <Input
                    type="date"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    className="mt-1"
                    data-testid="input-meeting-date"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Time</label>
                  <Input
                    type="time"
                    value={meetingTime}
                    onChange={(e) => setMeetingTime(e.target.value)}
                    className="mt-1"
                    data-testid="input-meeting-time"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Location</label>
                <Input
                  value={meetingLocation}
                  onChange={(e) => setMeetingLocation(e.target.value)}
                  placeholder="Conference Room 1"
                  className="mt-1"
                  data-testid="input-meeting-location"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Participants (comma-separated emails)</label>
                <Input
                  value={meetingParticipants}
                  onChange={(e) => setMeetingParticipants(e.target.value)}
                  placeholder="parent@email.com, teacher@school.com"
                  className="mt-1"
                  data-testid="input-meeting-participants"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Agenda</label>
                <Textarea
                  value={meetingAgenda}
                  onChange={(e) => setMeetingAgenda(e.target.value)}
                  placeholder="Meeting agenda..."
                  className="mt-1 resize-none"
                  data-testid="textarea-meeting-agenda"
                />
              </div>
              <Button
                onClick={() => createMeetingMutation.mutate()}
                disabled={createMeetingMutation.isPending || !meetingCaseId || !meetingDate || !meetingTime}
                className="w-full"
                data-testid="button-create-meeting"
              >
                {createMeetingMutation.isPending ? "Scheduling..." : "Schedule Meeting"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}
            </div>
          ) : !meetings || meetings.length === 0 ? (
            <div className="p-12 text-center">
              <Calendar className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
              <p className="text-muted-foreground">No meetings scheduled</p>
            </div>
          ) : (
            <div className="divide-y">
              {meetings.map((m) => (
                <div key={m.id} className="px-6 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-1/10 flex-shrink-0 mt-0.5">
                        <Calendar className="h-5 w-5 text-chart-1" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {format(new Date(m.meetingDate), "EEEE, MMMM d, yyyy")}
                        </p>
                        <p className="text-xs text-muted-foreground flex items-center gap-3 mt-0.5 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {format(new Date(m.meetingDate), "h:mm a")}
                          </span>
                          {m.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {m.location}
                            </span>
                          )}
                        </p>
                        {m.agenda && (
                          <p className="text-xs text-muted-foreground mt-1">{m.agenda}</p>
                        )}
                        {m.minutes && (
                          <div className="mt-2 p-2 rounded-md bg-muted/30 text-sm text-foreground">
                            <span className="text-xs font-medium text-muted-foreground">Minutes: </span>
                            {m.minutes}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge variant="secondary" className="text-xs capitalize">{m.status}</Badge>
                      {!m.minutesSubmitted && m.status !== "scheduled" && (
                        <Dialog
                          open={showMinutesId === m.id}
                          onOpenChange={(open) => {
                            setShowMinutesId(open ? m.id : null);
                            if (!open) setMinutesText("");
                          }}
                        >
                          <DialogTrigger asChild>
                            <Button size="sm" variant="outline" data-testid={`button-submit-minutes-${m.id}`}>
                              <FileText className="mr-1 h-3 w-3" /> Add Minutes
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Submit Meeting Minutes</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 pt-2">
                              <Textarea
                                value={minutesText}
                                onChange={(e) => setMinutesText(e.target.value)}
                                placeholder="Enter meeting minutes..."
                                className="min-h-[150px] resize-none"
                                data-testid="textarea-minutes"
                              />
                              <Button
                                onClick={() => submitMinutesMutation.mutate()}
                                disabled={submitMinutesMutation.isPending || !minutesText.trim()}
                                className="w-full"
                                data-testid="button-save-minutes"
                              >
                                {submitMinutesMutation.isPending ? "Saving..." : "Submit Minutes"}
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}
                      {m.minutesSubmitted && (
                        <Badge className="bg-chart-2/10 text-chart-2 text-xs">Minutes Done</Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
