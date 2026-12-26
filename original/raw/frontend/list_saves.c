#include "saves.h"

// 004c4040
/* Fill the list of saved games with their names. Without a name the place is empty. To load there
   are two more: the quick save, and the automatic one if there is one. The original has no row for
   that */
void list_saves(T_save_list *list, int to_load)
{
  char path[272];
  byte record[0x1398];
  if (list->entries) free_1(list->entries);
  list->count = to_load ? QUICK_SAVE : OWN_PLACES;
  path_of_record(path, AUTOMATIC_SAVE);
  if (to_load && get_file_attrs(path)) {
    list->count = AUTOMATIC_SAVE;
    list->flags |= SCROLLS;  // the box has room for 9
  }
  list->entries = malloc_1(list->count * sizeof(T_save_entry));
  for (int i = 0; i < list->count; i++) {
    T_save_entry *entry = &list->entries[i];
    for (int k = 0; k < 260; k++) entry->name[k] = 0;
    entry->pointed = 0;
    entry->slot = i + 1;
    path_of_record(path, entry->slot);
    int length = 0;
    file_name_validation(global_string_buffer, path);
    read_file_to_mem(global_string_buffer, record, 0x1398, &length);
    if (length != 0x1398) continue;
    // "Quicksave", "Auto Quick Save", and what stands for no name
    if (entry->slot == QUICK_SAVE) _wcscpy(entry->name, DAT_00973e24);
    else if (entry->slot == AUTOMATIC_SAVE) _wcscpy(entry->name, DAT_00972fc8);
    else if (!record[0x38]) _wcscpy(entry->name, DAT_00973018);
    else for (int k = 0; record[0x38 + k]; k++) entry->name[k] = (int8_t)record[0x38 + k];
  }
}
