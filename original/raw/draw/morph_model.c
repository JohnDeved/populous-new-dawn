#include "../original.h"

// Bits of render_flags
enum { HELD = 0x400, RUNS_ON = 0x800, ONCE = 0x1000 };

// 0040c9f0
/* Write the present shape of an object into its model. All objects with that model share it */
void morph_model(T_object *object)
{
  T_morph *morph = &morphs[object->morph];
  T_model *model = models + morph->model;
  short *way = (short *)&object->field_0x74;  // from one model to another
  if (object->render_flags & ONCE) {
    int step = object->render_flags & HELD ? object->field_0x71 : *(short *)&object->field_0x72 >> 2;
    morph_points(model, models + way[0], models + way[1], step, object->field_0x71);
    return;
  }

  int step = ((ushort)object->frame_time >> 2) % (morph->parts[morph->part_count - 1].last + 1);
  if (object->render_flags & RUNS_ON) {
    // The frame before the one where it stops
    if (object->field_0x70 - step == 1) object->render_flags &= ~RUNS_ON;
  } else if (object->render_flags & HELD) {
    step = object->field_0x70;
  }
  int i = 0;
  while (i < morph->part_count && !(morph->parts[i].first <= step && step <= morph->parts[i].last)) i++;
  way[0] = morph->parts[i].from;
  morph_points(model, models + morph->parts[i].from, models + morph->parts[i].to,
               step - morph->parts[i].first, morph->lengths[i] + 1);
}
