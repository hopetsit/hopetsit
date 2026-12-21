/// Deux appuis sur la même action partagent la requête, même en cas d'erreur.
class PendingActions675<T> {
  final Map<Object, Future<T>> _pending = {};
  Future<T> run(Object key, Future<T> Function() task) =>
      _pending.putIfAbsent(key, () => Future<T>.sync(task).whenComplete(() {
        _pending.remove(key);
      }));
}
