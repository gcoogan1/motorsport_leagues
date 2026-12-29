import { FormProvider, useForm } from "react-hook-form";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import { useSelector } from "react-redux";

import ChatIcon from "@assets/Icon/Chat.svg?react";
import PanelLayout from "@/components/Panels/components/PanelLayout/PanelLayout";
import Button from "@/components/Button/Button";
import TextInput from "@/components/Inputs/TextInput/TextInput";
import Avatar from "@/components/Avatar/Avatar";
import { selectFirstCreatedProfile } from "@/store/profile/profile.selectors";
import {
  Bubble,
  ChatBody,
  InputRow,
  MessageList,
  MessageGroup,
  UserMessage,
  MessageUsername,
  MessageAvatar,
  TypingBubble,
  TableContainer,
} from "./Chat.styles";
import { useLeagueChat } from "@/services/hooks/chat/useLeagueChat";

type ChatFormValues = {
  message: string;
};

const markdownComponents: Components = {
  table: ({ children }) => (
    <TableContainer role="region" aria-label="Chat table" tabIndex={0}>
      <table>{children}</table>
    </TableContainer>
  ),
};

const ChatWidget = () => {
  const { messages, sendMessage, isLoading, error } = useLeagueChat();
  const profile = useSelector(selectFirstCreatedProfile);
  const formMethods = useForm<ChatFormValues>({ defaultValues: { message: "" } });
  const { handleSubmit, reset } = formMethods;

  const handleOnSubmit = ({ message }: ChatFormValues) => {
    const trimmed = message.trim();
    if (!trimmed) return;
    sendMessage(trimmed);
    reset();
  };

  return (
    <PanelLayout panelTitleIcon={<ChatIcon />} panelTitle="AI Assistant">
      <ChatBody>
        <MessageList>
          {messages.map((message, i) => (
            <MessageGroup key={i} $role={message.role}>
              {message.role === "user" && profile ? (
                <UserMessage>
                  <MessageUsername>{profile.username}</MessageUsername>
                  <MessageAvatar>
                    <Avatar
                      avatarType={profile.avatar_type}
                      avatarValue={profile.avatar_value}
                      size="medium"
                    />
                  </MessageAvatar>
                  <Bubble $role={message.role}>
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                      {message.content}
                    </ReactMarkdown>
                  </Bubble>
                </UserMessage>
              ) : (
                <Bubble $role={message.role}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                    {message.content}
                  </ReactMarkdown>
                </Bubble>
              )}
            </MessageGroup>
          ))}
          {isLoading && <TypingBubble $role="assistant">Thinking...</TypingBubble>}
          {error && <TypingBubble $role="assistant">{error}</TypingBubble>}
        </MessageList>

        <FormProvider {...formMethods}>
          <InputRow onSubmit={handleSubmit(handleOnSubmit)}>
            <TextInput
              name="message"
              placeholder="Type here..."
            />
            <Button type="submit" isLoading={isLoading} loadingText="Sending...">
              Send
            </Button>
          </InputRow>
        </FormProvider>
      </ChatBody>
    </PanelLayout>
  );
};

export default ChatWidget;
