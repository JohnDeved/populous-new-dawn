#include "../original.h"

// 004e6550
/* Start a task that sends guards or patrols for up to four guard entries */

void request_marker_task(T_tribe *tribe,int entry_1,undefined4 entry_2,undefined4 entry_3,
                        undefined4 entry_4,undefined1 flag)

{
  int entry;
  int index;
  int *next_entry;
  int *cells;
  int slot;
  int entries [4];

  index = find_free_task(tribe);
  if (index != -1) {
    set_task(tribe,index,0x18,0,0,0,0);
    entries[0] = entry_1;
    entries[1] = entry_2;
    entries[2] = entry_3;
    entries[3] = entry_4;
    slot = 0;
    cells = &tribe->tasks[index].remaining;
    next_entry = entries;
    do {
      *(short *)cells = -1;
      entry = *next_entry;
      if (entry != -1) {
        *(short *)cells = (short)(char)tribe->guard_entries[entry * 8];
        *(short *)(cells + 2) = (short)(char)tribe->guard_entries[entry * 8 + 1];
        tribe->tasks[index].shares[slot + -0x30] = tribe->guard_entries[entry * 8 + 2];
        tribe->tasks[index].shares[slot + -0x2c] = tribe->guard_entries[entry * 8 + 3];
        tribe->tasks[index].shares[slot + -0x28] = tribe->guard_entries[entry * 8 + 4];
        tribe->tasks[index].shares[slot + -0x24] = tribe->guard_entries[entry * 8 + 5];
      }
      cells = (int *)((int)cells + 2);
      next_entry = next_entry + 1;
      slot = slot + 1;
    } while (next_entry < entries + 4);
    tribe->tasks[index].field_0x29 = 0;
    tribe->tasks[index].field_0x2a = flag;
    tribe->tasks[index].scratch = -1;
  }
  return;
}
