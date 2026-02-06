import React from 'react';
import { List, Datagrid, TextField, DateField, Edit, SimpleForm, TextInput, SelectInput, Create } from 'react-admin';

export const KnowledgeList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="name" />
      <TextField source="type" />
      <TextField source="category" />
      <TextField source="status" />
      <DateField source="created_at" />
    </Datagrid>
  </List>
);

export const KnowledgeEdit = () => (
  <Edit>
    <SimpleForm>
      <TextInput source="name" />
      <SelectInput source="type" choices={[
        { id: 'excel', name: 'Excel' },
        { id: 'pdf', name: 'PDF' },
        { id: 'text', name: 'Text' },
        { id: 'url', name: 'URL' },
      ]} />
      <TextInput source="category" />
      <TextInput source="status" />
    </SimpleForm>
  </Edit>
);

export const KnowledgeCreate = () => (
  <Create>
    <SimpleForm>
      <TextInput source="name" />
      <SelectInput source="type" choices={[
        { id: 'excel', name: 'Excel' },
        { id: 'pdf', name: 'PDF' },
        { id: 'text', name: 'Text' },
        { id: 'url', name: 'URL' },
      ]} />
      <TextInput source="category" />
    </SimpleForm>
  </Create>
);
