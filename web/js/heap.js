// Bounded min-heap: keeps the k best items in O(n log k).
// better(a, b) is true when a ranks above b; the root is the weakest kept item.

export function topK(items, k, better) {
  if (k <= 0) return [];
  const heap = [];

  const siftUp = (i) => {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!better(heap[parent], heap[i])) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };

  const siftDown = (i) => {
    for (;;) {
      let weakest = i;
      for (const child of [2 * i + 1, 2 * i + 2]) {
        if (child < heap.length && better(heap[weakest], heap[child])) weakest = child;
      }
      if (weakest === i) return;
      [heap[weakest], heap[i]] = [heap[i], heap[weakest]];
      i = weakest;
    }
  };

  const pop = () => {
    const root = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      siftDown(0);
    }
    return root;
  };

  for (const item of items) {
    if (heap.length < k) {
      heap.push(item);
      siftUp(heap.length - 1);
    } else if (better(item, heap[0])) {
      heap[0] = item;
      siftDown(0);
    }
  }

  const result = new Array(heap.length);
  for (let i = result.length - 1; i >= 0; i--) result[i] = pop();
  return result;
}
