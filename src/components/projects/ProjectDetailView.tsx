"use client";

import Link from "next/link";
import { Tabs, Stack, Group, Badge, Text, Anchor } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import type {
  Project,
  ProjectStatusHistory,
  InterviewPreparation,
  InterviewQuestion,
  InterviewAnswer,
  InterviewReverseQuestion,
  InterviewNote,
  CalendarEvent,
  InterviewPracticeSession,
} from "@/db/schema";
import {
  STATUS_LABELS,
  STATUS_COLORS,
  type ProjectStatus,
} from "@/types/project";
import { BasicInfoTab } from "./BasicInfoTab";
import { InterviewPrepTab } from "./InterviewPrepTab";
import { InterviewResearchTab } from "./InterviewResearchTab";
import { InterviewPracticeTab } from "./InterviewPracticeTab";
import { InterviewNoteTab } from "./InterviewNoteTab";
import { formatJstDateTime } from "@/lib/format-date";
import { resolveProjectDetailTab } from "@/lib/project-detail";
import { hasUserAnswers } from "@/lib/interview-prep";
import { parseStoredRetrospective } from "@/lib/retrospective";
import type { InterviewResearchPack } from "@/types/interview-research";

type QuestionWithAnswer = InterviewQuestion & {
  answer: InterviewAnswer | null;
};

interface ProjectDetailViewProps {
  project: Project;
  statusHistory: ProjectStatusHistory[];
  interviewPrep: InterviewPreparation | null;
  interviewQuestions: QuestionWithAnswer[];
  reverseQuestions: InterviewReverseQuestion[];
  interviewNote: InterviewNote | null;
  calendarEvent: CalendarEvent | null;
  researchPack: InterviewResearchPack | null;
  researchSources: string[];
  researchUpdatedAt: string | null;
  practiceSession: InterviewPracticeSession | null;
  initialTab?: string;
}

export function ProjectDetailView({
  project,
  statusHistory,
  interviewPrep,
  interviewQuestions,
  reverseQuestions,
  interviewNote,
  calendarEvent,
  researchPack,
  researchSources,
  researchUpdatedAt,
  practiceSession,
  initialTab,
}: ProjectDetailViewProps) {
  const tab = resolveProjectDetailTab(initialTab);

  return (
    <Stack gap="md">
      <Anchor
        component={Link}
        href="/dashboard"
        size="sm"
        underline="hover"
        style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
      >
        <IconArrowLeft size={16} />
        案件一覧へ戻る
      </Anchor>
      <Tabs defaultValue={tab} key={tab}>
        <Tabs.List>
          <Tabs.Tab value="basic">基本情報</Tabs.Tab>
          <Tabs.Tab value="interview_research">面談対策</Tabs.Tab>
          <Tabs.Tab value="interview_prep">面談準備</Tabs.Tab>
          <Tabs.Tab value="interview_practice">面談練習</Tabs.Tab>
          <Tabs.Tab value="interview_note">面談メモ</Tabs.Tab>
          <Tabs.Tab value="history">履歴</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="basic">
          <BasicInfoTab project={project} />
        </Tabs.Panel>

        <Tabs.Panel value="interview_research">
          <InterviewResearchTab
            project={project}
            pack={researchPack}
            sources={researchSources}
            updatedAt={researchUpdatedAt}
            hasUserAnswers={hasUserAnswers(interviewQuestions)}
          />
        </Tabs.Panel>

        <Tabs.Panel value="interview_prep">
          <InterviewPrepTab
            project={project}
            prep={interviewPrep}
            questions={interviewQuestions}
            reverseQuestions={reverseQuestions}
            calendarUrl={calendarEvent?.calendarUrl ?? null}
            hasPriorRetrospective={
              parseStoredRetrospective(interviewNote?.retrospective) !== null
            }
            hasResearchPack={researchPack !== null}
          />
        </Tabs.Panel>

        <Tabs.Panel value="interview_practice">
          <InterviewPracticeTab
            projectId={project.id}
            questions={interviewQuestions}
            session={practiceSession}
          />
        </Tabs.Panel>

        <Tabs.Panel value="interview_note">
          <InterviewNoteTab project={project} note={interviewNote} />
        </Tabs.Panel>

        <Tabs.Panel value="history">
          <Stack gap="xs" p="md">
            {statusHistory.map((h) => (
              <Group key={h.id} gap="xs">
                <Text size="sm" c="dimmed">
                  {formatJstDateTime(h.changedAt)}
                </Text>
                <Badge variant="light" size="sm">
                  {STATUS_LABELS[h.fromStatus as ProjectStatus] ??
                    h.fromStatus ??
                    "開始"}
                </Badge>
                <Text size="xs">→</Text>
                <Badge
                  variant="filled"
                  size="sm"
                  color={STATUS_COLORS[h.toStatus as ProjectStatus]}
                >
                  {STATUS_LABELS[h.toStatus as ProjectStatus] ?? h.toStatus}
                </Badge>
                {h.reason && (
                  <Text size="xs" c="dimmed">
                    ({h.reason})
                  </Text>
                )}
              </Group>
            ))}
            {statusHistory.length === 0 && (
              <Text size="sm" c="dimmed">
                履歴がありません。
              </Text>
            )}
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
