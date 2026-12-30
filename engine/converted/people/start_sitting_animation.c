#include "../original.h"

// 004d3250
/* Start the sitting animation of a person in a building; return its length in turns. */

short start_sitting_animation(T_person *person)

{
  byte bVar1;

  bVar1 = *(byte *)(person_animation_rows + person->model + 0x75);
  set_person_animation(person,(ushort)bVar1);
  person->frame = 0;
  person->frame_time = 1;
  return (byte)(animation_directions[(short)person_animations[(uint)(ushort)bVar1 * 2]].frame_count *
                (draw_types[person->draw_type].step + 1));
}
