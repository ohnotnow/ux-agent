<?php

/**
 * Runs a Laravel app against a throwaway SQLite database, so that saving and deleting can be filmed without touching
 * the developer's own data, and so that an out-of-date local database doesn't matter.
 *
 *   php scratch-app.php /path/to/app setup [SeederClass]       build and seed the database (TestDataSeeder by default)
 *   php scratch-app.php /path/to/app artisan <command ...>     run an artisan command against it
 *   php -S 127.0.0.1:8979 -t /path/to/app/public scratch-app.php   serve the app from it
 *
 * Everything it writes goes in /path/to/app/.all-done/.scratch-app, which can be thrown away afterwards. It changes the
 * app's settings in memory only: the app's .env is loaded by Laravel as usual, and never printed or edited.
 */

use Illuminate\Contracts\Console\Kernel as ConsoleKernel;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Bootstrap\LoadConfiguration;
use Illuminate\Http\Request;
use Symfony\Component\Console\Input\ArgvInput;
use Symfony\Component\Console\Output\ConsoleOutput;

$isServing = PHP_SAPI === 'cli-server';

if ($isServing && is_file($_SERVER['DOCUMENT_ROOT'].parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH))) {
    return false; // A built asset or an image: let PHP's own server send it.
}

$appPath = realpath($isServing ? dirname($_SERVER['DOCUMENT_ROOT']) : ($argv[1] ?? ''));
$command = $argv[2] ?? null;

if (! $appPath || ! is_file($appPath.'/bootstrap/app.php')) {
    exit("scratch-app: give the folder of a Laravel app\n");
}

if (! $isServing && ! in_array($command, ['setup', 'artisan'])) {
    exit("scratch-app: say 'setup' or 'artisan' after the app's folder\n");
}

if (is_file($appPath.'/bootstrap/cache/config.php')) {
    exit("scratch-app: the app's config is cached. Ask the developer to run 'artisan config:clear' first.\n");
}

$scratch = $appPath.'/.all-done/.scratch-app';
$database = $scratch.'/database.sqlite';

foreach (['framework/views', 'framework/sessions', 'framework/cache/data', 'logs', 'app'] as $folder) {
    is_dir("$scratch/storage/$folder") || mkdir("$scratch/storage/$folder", recursive: true);
}
is_file($database) || touch($database);

require $appPath.'/vendor/autoload.php';

/** @var Application $app */
$app = require $appPath.'/bootstrap/app.php';
$app->useStoragePath($scratch.'/storage');

$app->afterBootstrapping(LoadConfiguration::class, function (Application $app) use ($scratch, $database, $isServing) {
    $config = $app['config'];
    $pointAllAt = function (string $key, callable $settings) use ($config) {
        foreach (array_keys($config->get($key, [])) as $name) {
            $config->set("$key.$name", $settings($name));
        }
    };

    // Every connection, not just the default one, so nothing can reach a real database by asking for it by name.
    $pointAllAt('database.connections', fn () => ['driver' => 'sqlite', 'database' => $database, 'prefix' => '', 'foreign_key_constraints' => true]);
    $pointAllAt('cache.stores', fn () => ['driver' => 'file', 'path' => $scratch.'/storage/framework/cache/data']);
    $pointAllAt('queue.connections', fn () => ['driver' => 'sync']);
    $pointAllAt('mail.mailers', fn () => ['transport' => 'array']);
    $pointAllAt('broadcasting.connections', fn () => ['driver' => 'null']);
    $pointAllAt('filesystems.disks', fn (string $name) => ['driver' => 'local', 'root' => "$scratch/disks/$name", 'throw' => true]);

    // Anything that talks to Redis directly fails loudly instead of reaching the developer's.
    foreach ($config->get('database.redis', []) as $name => $connection) {
        if (is_array($connection) && array_key_exists('host', $connection)) {
            $config->set("database.redis.$name", ['host' => '127.0.0.1', 'port' => 1]);
        }
    }

    $config->set('session.driver', 'file');
    $config->set('session.files', $scratch.'/storage/framework/sessions');
    $config->set('session.domain', null);
    $config->set('session.secure', false);
    $config->set('scout.driver', null);
    $config->set('debugbar.enabled', false);

    if ($isServing) {
        $config->set('app.url', 'http://'.$_SERVER['HTTP_HOST']);
    }
});

if ($isServing) {
    $_SERVER['SCRIPT_NAME'] = '/index.php';
    $_SERVER['SCRIPT_FILENAME'] = $_SERVER['DOCUMENT_ROOT'].'/index.php';

    $kernel = $app->make(HttpKernel::class);
    $request = Request::capture();
    $response = $kernel->handle($request);
    $response->send();
    $kernel->terminate($request, $response);

    return;
}

$kernel = $app->make(ConsoleKernel::class);
$kernel->bootstrap();

if ($app['db']->connection()->getDatabaseName() !== $database) {
    exit("scratch-app: the app is not using the scratch database, so nothing was run\n");
}

$arguments = $command === 'setup'
    ? ['artisan', 'migrate:fresh', '--force', '--seed', '--seeder='.($argv[3] ?? 'TestDataSeeder')]
    : ['artisan', ...array_slice($argv, 3)];

exit($kernel->handle(new ArgvInput($arguments), new ConsoleOutput));
