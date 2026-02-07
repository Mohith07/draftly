import React from 'react';
import { List, Datagrid, TextField, DateField, Edit, SimpleForm, TextInput, SelectInput, Create, SimpleList } from 'react-admin';
import { EmptyState } from '../components/EmptyState';
import { ListSkeleton } from '../components/ListSkeleton';
import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

export const KnowledgeList = () => {
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <List
      empty={<EmptyState title="No knowledge sources yet" description="Upload FAQs, policies, or docs to generate better drafts." actionLabel="Add source" />}
      loading={<ListSkeleton rows={6} columns={4} />}
    >
      {isSmall ? (
        <SimpleList
          primaryText={(record) => record.name}
          secondaryText={(record) => `${record.type} • ${record.category || 'Uncategorized'}`}
          tertiaryText={(record) => record.status}
          linkType="edit"
        />
      ) : (
        <Datagrid rowClick="edit">
          <TextField source="id" />
          <TextField source="name" />
          <TextField source="type" />
          <TextField source="category" />
          <TextField source="status" />
          <DateField source="created_at" />
        </Datagrid>
      )}
    </List>
  );
};

export const KnowledgeEdit = () => (
  <Edit>
    <SimpleForm>
      <TextInput source="name" fullWidth />
      <SelectInput source="type" fullWidth choices={[
        { id: 'excel', name: 'Excel' },
        { id: 'pdf', name: 'PDF' },
        { id: 'text', name: 'Text' },
        { id: 'url', name: 'URL' },
      ]} />
      <TextInput source="category" fullWidth />
      <TextInput source="status" fullWidth />
    </SimpleForm>
  </Edit>
);

export const KnowledgeCreate = () => (
  <Create>
    <SimpleForm>
      <TextInput source="name" fullWidth />
      <SelectInput source="type" fullWidth choices={[
        { id: 'excel', name: 'Excel' },
        { id: 'pdf', name: 'PDF' },
        { id: 'text', name: 'Text' },
        { id: 'url', name: 'URL' },
      ]} />
      <TextInput source="category" fullWidth />
    </SimpleForm>
  </Create>
);
