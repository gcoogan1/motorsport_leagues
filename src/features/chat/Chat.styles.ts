import styled, { css } from "styled-components";
import { designTokens } from "@/app/design/tokens";
import { Username } from "@/components/Users/Profile/UserProfile.styles";

const { typography, layout, colors, borders } = designTokens;

export const ChatBody = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  flex: 1;
  min-height: 0;
`;

export const MessageList = styled.div`
  flex: 1;
  overflow-y: auto;
  min-height: 0;
  padding: ${layout.space.small} 0;
  display: flex;
  flex-direction: column;
  gap: ${layout.space.small};

  scrollbar-width: thin;
  scrollbar-color: ${colors.base.base4} transparent;

  &::-webkit-scrollbar {
    width: 2px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: ${colors.base.base4};
    border-radius: ${borders.radius.small};
  }
`;

export const MessageGroup = styled.div<{ $role: "user" | "assistant" }>`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: ${layout.space.xSmall};
  width: min(400px, 100%);
  align-self: ${({ $role }) =>
    $role === "user" ? "flex-end" : "flex-start"};
`;

export const UserMessage = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: ${layout.space.xSmall};
  align-items: start;
`;

export const MessageUsername = styled(Username).attrs({ $size: "medium" })`
  grid-column: 2;
  grid-row: 1;
  margin: 0;
`;

export const MessageAvatar = styled.div`
  grid-column: 1;
  grid-row: 1 / span 2;
`;

export const Bubble = styled.div<{ $role: "user" | "assistant" }>`
  align-self: ${({ $role }) =>
    $role === "user" ? "flex-end" : "flex-start"};

  color: ${colors.text.text1};
  width: min(400px, 100%);
  box-sizing: border-box;

  ${({ $role }) =>
    $role === "user" &&
    css`
      background: ${colors.base.translucent10};
      padding: ${layout.space.small};
      border-radius: ${borders.radius.small} ${borders.radius.xxLarge}
        ${borders.radius.xxLarge} ${borders.radius.xxLarge};
    `}

  overflow-wrap: anywhere;

  ${typography.body.mediumRegular}

  /* Markdown paragraph spacing */
  p {
    margin: 0;
  }

  p + p {
    margin-top: ${layout.space.small};
  }

  /* Bold text */
  strong {
    font-weight: 700;
    color: ${colors.text.text1};
  }

  /* Headings */
  h1,
  h2,
  h3,
  h4 {
    ${typography.body.mediumRegular}
    font-weight: 700;
    color: ${colors.text.text1};
    margin: ${layout.space.xxSmall} 0;
  }

  h1:first-child,
  h2:first-child,
  h3:first-child,
  h4:first-child {
    margin-top: 0;
  }

  /* Bullet and numbered lists */
  ul,
  ol {
    padding-left: ${layout.space.large};
    margin: ${layout.space.xxSmall} 0;
  }

  li {
    padding-left: ${layout.space.xxxSmall};
    margin: 0;
  }

  li:last-child {
    margin-bottom: 0;
  }

  /* Nested lists */
  li ul,
  li ol {
    margin: ${layout.space.xxxSmall} 0;
  }

  /* Links */
  a {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: ${layout.space.xxxSmall};
  }

  /* Inline code */
  code {
    font-family: monospace;
    font-size: 0.9em;
    background: ${colors.base.base3};
    padding: ${layout.space.xxxSmall} ${layout.space.xxSmall};
    border-radius: ${borders.radius.small};
  }

  /* Preserve whitespace in user messages */
  white-space: ${({ $role }) => ($role === "user" ? "pre-wrap" : "normal")};

  ${({ $role }) =>
    $role === "assistant" &&
    css`
      color: ${colors.text.text2};

      strong {
        color: ${colors.text.text1};
      }

      h1 strong,
      h2 strong,
      h3 strong,
      h4 strong,
      h5 strong,
      h6 strong {
        color: inherit;
      }

      h1,
      h2,
      h3,
      h4,
      h5,
      h6,
      ol > li > strong,
      ol > li > p > strong {
        color: ${({ theme }) => theme.theme.primaryA};
      }

      a {
        color: ${colors.position.gold};
      }

      li::marker {
        color: ${colors.text.text2};
      }

      hr {
        border: 0;
        border-top: 1px solid ${colors.base.base4};
        margin: ${layout.space.xSmall} 0;
      }

      code {
        color: ${colors.utility.link};
        background: ${colors.base.base2};
      }
    `}
`;

export const TableContainer = styled.div`
  max-width: 100%;
  overflow-x: auto;
  margin: ${layout.space.xSmall} 0;
  white-space: normal;

  &:focus-visible {
    outline: 2px solid ${colors.utility.focus};
    outline-offset: -2px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    ${typography.body.smallRegular}
  }

  th,
  td {
    padding: ${layout.space.xxSmall} ${layout.space.xSmall};
    border: 1px solid ${colors.base.base4};
    vertical-align: top;
    overflow-wrap: normal;
  }

  th {
    ${typography.body.smallBold}
    color: ${({ theme }) => theme.theme.primaryA};
    background: ${colors.base.base2};
  }

  tbody tr:nth-child(even) {
    background: ${colors.base.translucent10};
  }
`;

export const TypingBubble = styled(Bubble)`
  color: ${colors.text.text2};
  font-style: italic;
`;

export const InputRow = styled.form`
  display: flex;
  align-items: flex-start;
  gap: ${layout.space.xSmall};
  padding: ${layout.space.small};
  border-top: 1px solid ${colors.base.base3};
`;