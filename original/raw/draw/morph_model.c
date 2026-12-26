#include "../original.h"

// A morph: the model it changes, and its parts, each from one model to another
typedef struct {
  int model, parts, unused[20], lengths[20];
  struct { uint16_t from, to, length, first, last; } part[20];
} Morph;
_Static_assert(sizeof(Morph) == 4 * sizeof(T_morph0_struct), "morph");

// Bits of render_flags
enum { HELD = 0x400, RUNS_ON = 0x800, ONCE = 0x1000 };

// 0040c9f0
/* Write the present shape of an object into its model. All objects with that model share it */
void morph_model(T_object *object)
{
  Morph *morph = (Morph *)morph0_mem + object->morph;
  T_objs0_struct *model = objs0_mem + morph->model;
  short *way = (short *)&object->field_0x74;  // from one model to another
  if (object->render_flags & ONCE) {
    int step = object->render_flags & HELD ? object->field_0x71 : *(short *)&object->field_0x72 >> 2;
    morph_points(model, objs0_mem + way[0], objs0_mem + way[1], step, object->field_0x71);
    return;
  }

  int step = ((ushort)object->frame_time >> 2) % (morph->part[morph->parts - 1].last + 1);
  if (object->render_flags & RUNS_ON) {
    // The frame before the one where it stops
    if (object->field_0x70 - step == 1) object->render_flags &= ~RUNS_ON;
  } else if (object->render_flags & HELD) {
    step = object->field_0x70;
  }
  int i = 0;
  while (i < morph->parts && !(morph->part[i].first <= step && step <= morph->part[i].last)) i++;
  way[0] = morph->part[i].from;
  morph_points(model, objs0_mem + morph->part[i].from, objs0_mem + morph->part[i].to,
               step - morph->part[i].first, morph->lengths[i] + 1);
}
