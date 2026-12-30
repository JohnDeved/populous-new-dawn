#include "star_map.h"

typedef struct { int32_t number; float radius; int32_t parent; float orbit, angle, speed; int32_t level; } Line;

// Plain text behind a small code (0049cf40). Lines with # are notes
SMALL int read_lines(Line *lines)
{
  char *text = (char *)big_temp_buffer, path[272], folder[272];
  int32_t length;
  memcpy_1(folder, &data_dir_path, 0);
  _sprintf(path, s__s__s_00599b34, folder, s_plsdata_dat_00599b3c);
  file_name_validation(global_string_buffer, path);
  read_file_to_mem(global_string_buffer, text, 0xfffffff, &length);
  for (int i = 0; i < length; i++) {
    text[i] = ~(text[i] ^ 1 << (i - 3 & 7));
    if (text[i] == '\n') text[i] = 0;
  }
  int count = 0;
  for (char *at = text; at < text + length; at++) {
    if (*at != '#') {
      Line *line = &lines[count++];
      _sscanf(at, s__d__f__d__f__f__f__d_00599b1c, &line->number, &line->radius, &line->parent, &line->orbit,
              &line->angle, &line->speed, &line->level);
    }
    while (*at) at++;
  }
  return count;
}

SMALL void make_bodies(const Line *lines)
{
  star_map_bodies = malloc_1(star_map_body_count * sizeof(T_star_map_body));
  star_map_sun = -1;
  for (int i = 0; i < star_map_body_count; i++) {
    T_star_map_body *body = &star_map_bodies[i];
    body->radius = lines[i].radius;
    body->start_angle = body->angle = lines[i].angle;
    body->speed = lines[i].speed;
    body->level = lines[i].level;
    body->x = body->y = body->z = 0;
    body->completed = 0;
    body->node = next_node(PLANET);
    T_star_map_planet *planet = (T_star_map_planet *)body->node;
    planet->number = i;
    planet->across = planet->down = 0;
    planet->radius = body->radius;
    if (lines[i].parent == -1) star_map_sun = i;
  }
}

SMALL int same_ring(const Line *a, const Line *b)
{
  return a->parent == b->parent && a->orbit - .1 < b->orbit && b->orbit < a->orbit + .1;
}

// Bodies at the same distance from the same body share an orbit
SMALL void make_rings(const Line *lines)
{
  star_map_rings = malloc_1(star_map_body_count * sizeof(T_star_map_ring));
  star_map_ring_count = 0;
  for (int i = 0; i < star_map_body_count; i++) {
    int first = 0, count = 0;
    while (!same_ring(&lines[i], &lines[first])) first++;
    if (first < i) continue;
    T_star_map_ring *ring = &star_map_rings[star_map_ring_count];
    ring->parent = lines[i].parent;
    ring->radius = lines[i].orbit;
    ring->node = next_node(ORBIT);
    ring->bodies = malloc_1(star_map_body_count * sizeof(int32_t));
    ring->gaps = 0;
    for (int k = i; k < star_map_body_count; k++) {
      if (!same_ring(&lines[i], &lines[k])) continue;
      ring->bodies[count++] = k;
      star_map_bodies[k].ring = star_map_ring_count;
    }
    ring->body_count = count;
    star_map_ring_count++;
  }
  for (int i = 0; i < star_map_body_count; i++) {
    T_star_map_body *body = &star_map_bodies[i];
    body->rings = malloc_1(star_map_ring_count * sizeof(int32_t));
    body->ring_count = 0;
    for (int k = 0; k < star_map_ring_count; k++)
      if (star_map_rings[k].parent == i) body->rings[body->ring_count++] = k;
  }
}

SMALL void make_stars(int count)
{
  star_map_stars = next_node(STARS);
  star_map_stars->count = count;
  star_map_stars->points = malloc_1(count * 3 * sizeof(float));
  for (int i = 0; i < 3 * count; i++)
    star_map_stars->points[i] = (int)((uint32_t)next_random() % 10000 - 5000);
}

// The original also places clouds that it never draws. Their random numbers count
SMALL void skip_clouds(int count, int size, float nearest, int pictures)
{
  while (count--) {
    float place[3];
    do
      for (int i = 0; i < 3; i++) place[i] = (int)((uint32_t)next_random() % size - size / 2);
    while (length_of(place) < nearest);
    if (pictures) next_random();
  }
}

// 00411790
/* The bodies and their orbits, once, and which one the camera goes to */
void load_star_map_data(void)
{
  if (star_map_data_missing) {
    Line lines[64];
    star_map_data_missing = 0;
    star_map_body_count = read_lines(lines);
    make_bodies(lines);
    make_rings(lines);
    make_stars(1000);
    skip_clouds(12, 1000000, 100000, 0);
    skip_clouds(100, 100000, 1000, 1);
  }
  if (star_map_flags & NEW) {
    star_map_next = star_map_body_of(1);
    star_map_flags &= ~NEW;
  }
  star_map_body = star_map_next;
  star_map_zoom = ZOOM;
}
