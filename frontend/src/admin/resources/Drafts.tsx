import React from 'react';
import { List, Datagrid, TextField, DateField, Edit, SimpleForm, TextInput, SelectInput, Create, SimpleList } from 'react-admin';
import { EmptyState } from '../components/EmptyState';
import { ListSkeleton } from '../components/ListSkeleton';
import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

export const DraftList = () => {
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <List
      empty={<EmptyState title="No drafts yet" description="Drafts generated from inbox conversations will show up here." />}
      loading={<ListSkeleton rows={6} columns={4} />}
    >
      {isSmall ? (
        <SimpleList
          primaryText={(record) => `Draft #${record.id}`}
          secondaryText={(record) => `Status: ${record.status}`}
          tertiaryText={(record) => `Confidence: ${record.confidence_level}`}
          linkType="edit"
        />
      ) : (
        <Datagrid rowClick="edit">
          <TextField source="id" />
          <TextField source="status" />
          <TextField source="confidence_level" />
          <DateField source="created_at" />
        </Datagrid>
      )}
    </List>
  );
};

export const DraftEdit = () => (
  <Edit>
    <SimpleForm>
      <TextInput source="body" multiline minRows={6} fullWidth />
      <SelectInput source="status" fullWidth choices={[
        { id: 'suggested', name: 'Suggested' },
        { id: 'approved', name: 'Approved' },
        { id: 'sent', name: 'Sent' },
        { id: 'dismissed', name: 'Dismissed' },
      ]} />
    </SimpleForm>
  </Edit>
);

export const DraftCreate = () => (
  <Create>
    <SimpleForm>
      <TextInput source="body" multiline minRows={6} fullWidth />
      <SelectInput source="status" fullWidth choices={[
        { id: 'suggested', name: 'Suggested' },
        { id: 'approved', name: 'Approved' },
        { id: 'sent', name: 'Sent' },
        { id: 'dismissed', name: 'Dismissed' },
      ]} />
    </SimpleForm>
  </Create>
);
