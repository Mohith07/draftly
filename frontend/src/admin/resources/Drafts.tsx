import React from 'react';
import { List, Datagrid, TextField, DateField, Edit, SimpleForm, TextInput, SelectInput, Create } from 'react-admin';

export const DraftList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="status" />
      <TextField source="confidence_level" />
      <DateField source="created_at" />
    </Datagrid>
  </List>
);

export const DraftEdit = () => (
  <Edit>
    <SimpleForm>
      <TextInput source="body" multiline minRows={6} />
      <SelectInput source="status" choices={[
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
      <TextInput source="body" multiline minRows={6} />
      <SelectInput source="status" choices={[
        { id: 'suggested', name: 'Suggested' },
        { id: 'approved', name: 'Approved' },
        { id: 'sent', name: 'Sent' },
        { id: 'dismissed', name: 'Dismissed' },
      ]} />
    </SimpleForm>
  </Create>
);
