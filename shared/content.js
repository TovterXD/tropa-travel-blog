export const categories = ['Маршруты', 'Города', 'Природа', 'Еда', 'Советы']
export const covers =
  'dolomites3 lake1 kyoto2 desert2 portugal2 lisbon1 iceland0 bali2 norway0 camp1 paris0 istanbul2 road0 dolomites4 dolomites2'
    .split(' ')
    .map((key) => '/covers/' + key + '.jpg')
