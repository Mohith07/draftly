# Draftly — Frontend IA (Inbox-First)

## Information Architecture
**Primary**
- Inbox (conversation list + thread + draft panel)
- Drafts (optional list view)
- Knowledge (sources list + detail)
- Settings (team, channels, templates/guardrails, integrations)

**Secondary**
- Search
- Analytics (optional)
- Help/Feedback

## Key Screens
### Inbox (WhatsApp Business–style)
- **Left:** Conversation list (avatar, name, last msg, status chip)
- **Center:** Thread view
- **Right:** Draft panel (AI draft + approval actions)

### Draft Detail
- Draft editor
- Versions/history
- Approvals + context

### Knowledge Sources
- List: type, status, last sync
- Detail: chunks/pages, search, upload/resync

### Settings
- Team & Roles
- WhatsApp Business connection
- Templates & Tone
- Guardrails
- Integrations

## React-Admin + MUI Plan
Top level:
```
<Admin dataProvider authProvider>
  <CustomLayout>
    <Resource name="inbox" list={InboxPage} />
    <Resource name="drafts" list={DraftList} edit={DraftDetail} />
    <Resource name="knowledge" list={KnowledgeList} edit={KnowledgeDetail} />
    <Resource name="settings" list={SettingsPage} />
  </CustomLayout>
</Admin>
```

Core components:
- ConversationList
- ThreadView
- DraftPanel + ApprovalBar
- KnowledgeSourceCard
- StatusBadge
