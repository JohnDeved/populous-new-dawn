#include "../original.h"

// 0049a3f0
/* Next cell of a running search */

char next_search_cell(byte index,uint *x_out,uint *y_out)

{
  T_cell_search *search = &cell_searches[index];
  short *step = (short *)&search->field_0x6;
  short *entry = (short *)&search->field_0xa;
  short *ring;  /* start of its cells in the table, number of cells */
  int skipped;
  uint x;
  uint y;
  char found;

  found = '\x01';
  if (search->type == 1) {  /* square rings: radius 4, side 5, step 6 */
    switch(search->field_0x5) {
    case 0:
      x = (int)*step - (uint)search->field_0x4;
      y = (uint)search->field_0x4;
      break;
    case 1:
      x = (uint)search->field_0x4;
      y = x - (int)*step;
      break;
    case 2:
      x = (uint)search->field_0x4 - (int)*step;
      y = -(uint)search->field_0x4;
      break;
    case 3:
      x = -(uint)search->field_0x4;
      y = (int)*step - (uint)search->field_0x4;
    }
    *step = *step + 1;
    if ((int)((uint)search->field_0x4 * 2) <= (int)*step) {
      *step = 0;
      search->field_0x5 = search->field_0x5 + 1;
      if (3 < search->field_0x5) {
        search->field_0x5 = 0;
        search->field_0x4 = search->field_0x4 + 1;
        if (search->field_0x3 < search->field_0x4) {
          found = '\0';
        }
      }
    }
  }
  else if (search->type == 2) {  /* rings of the table: ring 2, last ring 3, turn 4, end 8 */
    x = (uint)(char)ring_search_table[*entry + 0x80];
    y = (uint)(char)ring_search_table[*entry + 0x81];
    ring = (short *)(ring_search_table + (uint)search->field_0x2 * 4);
    *step = *step + 1;
    if (ring[1] < *step) {
      search->field_0x2 = search->field_0x2 + 1;
      if (search->field_0x3 < search->field_0x2) {
        found = '\0';
      }
      else {
        *step = 0;
        ring = (short *)(ring_search_table + (uint)search->field_0x2 * 4);
        *(short *)&search->field_0x8 = ring[1] * 2 + ring[0];
        skipped = (int)*(short *)&search->field_0x4 * (int)ring[1];
        *entry = (short)((skipped + (skipped >> 0x1f & 0x7ffU)) >> 0xb) * 2 + ring[0];
      }
    }
    else {
      *entry = *entry + 2;
      if (*(short *)&search->field_0x8 <= *entry) {
        *entry = ring[0];
      }
    }
  }
  if (found != '\0') {
    *x_out = x;
    *y_out = y;
  }
  return found;
}
